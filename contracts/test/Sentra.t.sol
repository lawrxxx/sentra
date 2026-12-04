// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test, Vm} from "forge-std/Test.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {AbstractPayer} from "@reactive/src/base/AbstractPayer.sol";
import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

import {MockRiskProtocol} from "../src/MockRiskProtocol.sol";
import {SentraMonitor} from "../src/SentraMonitor.sol";
import {SentraVault} from "../src/SentraVault.sol";
import {SentraTestToken} from "../src/SentraTestToken.sol";
import {MockSystemContract, MockCallbackProxy} from "./mocks/ReactiveMocks.sol";

/// @dev Token whose transfers to a blocked address revert, to exercise failed protective actions.
contract BlockingToken is ERC20 {
    mapping(address => bool) public blocked;

    constructor() ERC20("Blocking", "BLK") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setBlocked(address a, bool b) external {
        blocked[a] = b;
    }

    function _update(address from, address to, uint256 value) internal override {
        require(!blocked[to], "blocked");
        super._update(from, to, value);
    }
}

contract SentraTest is Test {
    address constant SYSTEM_ADDR = 0x8888888888888888888888888888888888888888;
    uint256 constant ORIGIN = 1301;
    uint256 constant DEST = 84532;
    bytes32 constant HARBOR = keccak256("harbor-lend");
    bytes32 constant MERIDIAN = keccak256("meridian-swap");

    MockSystemContract system;
    MockCallbackProxy proxy;
    MockRiskProtocol protocol;
    SentraMonitor monitor;
    SentraVault vault;
    SentraTestToken usd;

    address deployer = makeAddr("deployer");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address attacker = makeAddr("attacker");

    uint256 deliveredRequests;

    function setUp() public {
        vm.warp(1_750_000_000);
        MockSystemContract impl = new MockSystemContract();
        vm.etch(SYSTEM_ADDR, address(impl).code);
        system = MockSystemContract(payable(SYSTEM_ADDR));
        proxy = new MockCallbackProxy();

        vm.startPrank(deployer);
        protocol = new MockRiskProtocol();
        protocol.listProtocol(HARBOR, "Harbor Lend");
        protocol.listProtocol(MERIDIAN, "Meridian Swap");

        monitor = new SentraMonitor(ORIGIN, address(protocol), DEST);
        vault =
            new SentraVault(IPayable(payable(address(proxy))), address(monitor), ORIGIN, address(protocol));
        monitor.setVault(address(vault));

        usd = new SentraTestToken("Sentra Test Dollar", "tUSD", 6, 10_000e6);
        vault.configureToken(address(usd), true, 0);
        vm.stopPrank();

        _fund(alice, 1_000e6);
        _fund(bob, 1_000e6);
    }

    // ------------------------------------------------------------------ helpers

    function _fund(address who, uint256 amount) internal {
        vm.startPrank(who);
        usd.claim();
        usd.approve(address(vault), type(uint256).max);
        vault.deposit(address(usd), amount);
        vm.stopPrank();
    }

    function _toRecord(Vm.Log memory l, uint256 chainId)
        internal
        pure
        returns (IReactive.LogRecord memory r)
    {
        r.chainId = chainId;
        r.contractAddress = l.emitter;
        r.opCode = l.topics.length;
        if (l.topics.length > 0) r.topic0 = uint256(l.topics[0]);
        if (l.topics.length > 1) r.topic1 = uint256(l.topics[1]);
        if (l.topics.length > 2) r.topic2 = uint256(l.topics[2]);
        if (l.topics.length > 3) r.topic3 = uint256(l.topics[3]);
        r.data = l.data;
        r.blockNumber = 1;
    }

    /// @dev Feed every log recorded since the last call to the monitor, as Reactive Network would.
    function _relayLogs() internal {
        Vm.Log[] memory logs = vm.getRecordedLogs();
        for (uint256 i = 0; i < logs.length; i++) {
            uint256 chainId;
            if (logs[i].emitter == address(protocol)) chainId = ORIGIN;
            else if (logs[i].emitter == address(vault)) chainId = DEST;
            else continue;
            vm.prank(SYSTEM_ADDR);
            monitor.react(_toRecord(logs[i], chainId));
        }
    }

    /// @dev Deliver all pending callback requests through the proxy.
    function _deliver() internal returns (uint256 delivered) {
        uint256 n = system.requestCount();
        for (uint256 i = deliveredRequests; i < n; i++) {
            MockSystemContract.Request memory q = system.getRequest(i);
            assertEq(q.chainId, DEST);
            assertEq(q.recipient, address(vault));
            (bool ok,) = proxy.deliver(q.sender, q.recipient, q.gasLimit, q.payload);
            assertTrue(ok, "callback reverted");
            delivered++;
        }
        deliveredRequests = n;
    }

    function _createRule(address who, bytes32 protocolId, uint8 mask, uint16 bps, uint128 max)
        internal
        returns (uint256 id)
    {
        vm.recordLogs();
        vm.prank(who);
        id = vault.createRule(
            address(usd), protocolId, mask, bps, max, SentraVault.Destination.SafeBalance, address(0), 0
        );
        _relayLogs();
    }

    function _signal(bytes32 protocolId, uint8 kind) internal returns (uint256 seq, bytes32 eventId) {
        vm.recordLogs();
        vm.prank(deployer);
        seq = protocol.raiseSignal(protocolId, kind, "test");
        eventId = vault.computeEventId(protocolId, kind, seq);
        _relayLogs();
    }

    function _active(address who) internal view returns (uint256 a) {
        (a,) = vault.balanceOf(who, address(usd));
    }

    function _safe(address who) internal view returns (uint256 s) {
        (, s) = vault.balanceOf(who, address(usd));
    }

    // ------------------------------------------------------------------ setup & subscriptions

    function test_monitorSubscribesToOriginAndVault() public view {
        assertEq(system.subscriptionCount(), 3);
        (address sub, uint256 chainId, address c, uint256 t0) = system.subscriptions(0);
        assertEq(sub, address(monitor));
        assertEq(chainId, ORIGIN);
        assertEq(c, address(protocol));
        assertEq(t0, monitor.RISK_SIGNAL_TOPIC());
        (, chainId, c,) = system.subscriptions(1);
        assertEq(chainId, DEST);
        assertEq(c, address(vault));
    }

    function test_eventIdsAgreeAcrossChains() public view {
        assertEq(monitor.computeEventId(HARBOR, 0, 7), vault.computeEventId(HARBOR, 0, 7));
    }

    // ------------------------------------------------------------------ the full flow

    function test_fullFlow_emergencyMovesFundsToSafeBalance() public {
        uint256 ruleId = _createRule(alice, HARBOR, 1, 10_000, 0);
        (bool tracked,,,,) = monitor.trackedRule(ruleId);
        assertTrue(tracked, "monitor should mirror the rule");

        vm.warp(block.timestamp + 30);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        assertEq(system.requestCount(), 1, "one callback requested");

        vm.warp(block.timestamp + 12);
        assertEq(_deliver(), 1);

        assertEq(_active(alice), 0);
        assertEq(_safe(alice), 1_000e6);
        SentraVault.Execution memory ex = vault.getExecution(eventId, ruleId);
        assertEq(uint8(ex.status), uint8(SentraVault.ExecStatus.Completed));
        assertEq(ex.amount, 1_000e6);
        assertEq(ex.latency, 12, "latency measured from origin timestamp");
        assertEq(vault.getRule(ruleId).executionCount, 1);

        // Bob had no rule and is untouched.
        assertEq(_active(bob), 1_000e6);
    }

    function test_signalForOtherProtocolOrKindDoesNotTrigger() public {
        _createRule(alice, HARBOR, 1, 10_000, 0); // emergency mode only
        _signal(MERIDIAN, 0);
        _signal(HARBOR, 1); // withdrawals paused: not in mask
        assertEq(system.requestCount(), 0);
        assertEq(_active(alice), 1_000e6);
    }

    function test_walletDestinationSendsTokensOut() public {
        vm.recordLogs();
        vm.prank(alice);
        uint256 id = vault.createRule(
            address(usd), HARBOR, 7, 5_000, 0, SentraVault.Destination.Wallet, address(0), 0
        );
        _relayLogs();
        uint256 before = usd.balanceOf(alice);
        vm.warp(block.timestamp + 1);
        (, bytes32 eventId) = _signal(HARBOR, 2);
        _deliver();
        assertEq(usd.balanceOf(alice) - before, 500e6);
        assertEq(_active(alice), 500e6);
        assertEq(uint8(vault.getExecution(eventId, id).status), uint8(SentraVault.ExecStatus.Completed));
    }

    function test_batchesLargeRuleSets() public {
        for (uint256 i = 0; i < 10; i++) {
            address u = makeAddr(string(abi.encode(i)));
            _fund(u, 10e6);
            _createRule(u, HARBOR, 1, 10_000, 0);
        }
        vm.warp(block.timestamp + 1);
        _signal(HARBOR, 0);
        assertEq(system.requestCount(), 2, "8 + 2 rules => two callbacks");
        assertEq(_deliver(), 2);
        assertEq(_safe(makeAddr(string(abi.encode(uint256(9))))), 10e6);
    }

    /// @dev Reactive Network caps a reactive transaction at 900,000 gas. With the most rules a protocol can
    ///      have (64, all matching), react() plus its 8 callback requests must stay well under that, and each
    ///      callback (8 rules) must fit the callback gas limit after the proxy's own overhead (~130k).
    ///      The mock system contract stores each request, which costs more than emitting an event, so this
    ///      overestimates the request cost; the live per-request cost is measured by scripts/measure-latency.mjs.
    function test_worstCaseFitsReactiveAndCallbackGasLimits() public {
        for (uint256 i = 0; i < 64; i++) {
            address u = makeAddr(string(abi.encode("gas", i)));
            _fund(u, 10e6);
            _createRule(u, HARBOR, 7, 10_000, 0);
        }
        vm.warp(block.timestamp + 1);
        vm.recordLogs();
        vm.prank(deployer);
        protocol.raiseSignal(HARBOR, 2, "gas");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        IReactive.LogRecord memory r = _toRecord(logs[logs.length - 1], ORIGIN);
        // First pass with the request stubbed out: the monitor's own work (matching, bookkeeping, encoding).
        uint256 snap = vm.snapshotState();
        vm.mockCall(SYSTEM_ADDR, abi.encodeWithSelector(MockSystemContract.requestCallbackV_1_0.selector), "");
        vm.prank(SYSTEM_ADDR);
        uint256 g = gasleft();
        monitor.react(r);
        uint256 ownGas = g - gasleft();
        emit log_named_uint("react() own gas, 64 rules / 8 callback requests", ownGas);
        // Measured on Lasna (docs/EVIDENCE.md): a 1-rule signal reaction used 198,137 gas and a rule-tracking
        // reaction 164,566, against 124,824 and 100,279 of own work here. That puts the fixed cost of a reactive
        // transaction at ~64k and one callback request at ~9k. Allow 3x on both.
        assertLt(ownGas + 3 * 64_000 + 8 * 3 * 9_000, 900_000, "react() must fit the 900k reactive gas cap");
        vm.clearMockedCalls();
        vm.revertToState(snap);

        vm.prank(SYSTEM_ADDR);
        monitor.react(r);
        MockSystemContract.Request memory q = system.getRequest(0);
        g = gasleft();
        proxy.deliver(q.sender, q.recipient, q.gasLimit, q.payload);
        uint256 cbGas = g - gasleft();
        emit log_named_uint("callback gas, 8 rules", cbGas);
        assertLt(
            cbGas + 130_000,
            monitor.callbackGasLimit(),
            "callback must fit the gas limit after proxy overhead"
        );
    }

    // ------------------------------------------------------------------ authentication

    function test_reactOnlyCallableBySystem() public {
        IReactive.LogRecord memory r;
        vm.prank(attacker);
        vm.expectRevert(abi.encodeWithSelector(AbstractPayer.NotAuthorized.selector, attacker, SYSTEM_ADDR));
        monitor.react(r);
    }

    function test_vaultRejectsCallsNotFromProxy() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        uint256[] memory ids = new uint256[](1);
        ids[0] = id;
        bytes32 eventId = vault.computeEventId(HARBOR, 0, 1);
        vm.prank(attacker);
        vm.expectRevert(
            abi.encodeWithSelector(AbstractPayer.NotAuthorized.selector, attacker, address(proxy))
        );
        vault.onRiskSignal(address(monitor), HARBOR, 0, 1, block.timestamp, eventId, ids);
    }

    function test_vaultRejectsOtherReactiveContracts() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        uint256[] memory ids = new uint256[](1);
        ids[0] = id;
        bytes memory payload = abi.encodeWithSelector(
            SentraVault.onRiskSignal.selector,
            address(0),
            HARBOR,
            uint8(0),
            uint256(1),
            block.timestamp,
            vault.computeEventId(HARBOR, 0, 1),
            ids
        );
        (bool ok, bytes memory ret) = proxy.deliver(attacker, address(vault), 2_000_000, payload);
        assertFalse(ok);
        assertEq(
            ret,
            abi.encodeWithSelector(
                AbstractCallback.CallbackNotAuthorized.selector, attacker, address(monitor)
            )
        );
        assertEq(_active(alice), 1_000e6);
    }

    function test_vaultRejectsForgedEventId() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        uint256[] memory ids = new uint256[](1);
        ids[0] = id;
        bytes memory payload = abi.encodeWithSelector(
            SentraVault.onRiskSignal.selector,
            address(0),
            HARBOR,
            uint8(0),
            uint256(1),
            block.timestamp,
            keccak256("forged"),
            ids
        );
        (bool ok, bytes memory ret) = proxy.deliver(address(monitor), address(vault), 2_000_000, payload);
        assertFalse(ok);
        assertEq(ret, abi.encodeWithSelector(SentraVault.InvalidEventId.selector));
    }

    function test_monitorIgnoresLogsFromUnexpectedOrigins() public {
        _createRule(alice, HARBOR, 1, 10_000, 0);
        // A look-alike protocol on the right chain must not trigger anything.
        vm.prank(attacker);
        MockRiskProtocol fake = new MockRiskProtocol();
        vm.prank(attacker);
        fake.listProtocol(HARBOR, "fake");
        vm.recordLogs();
        vm.prank(attacker);
        fake.raiseSignal(HARBOR, 0, "fake");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        vm.prank(SYSTEM_ADDR);
        monitor.react(_toRecord(logs[0], ORIGIN));
        // Right contract, wrong chain.
        vm.recordLogs();
        vm.prank(deployer);
        protocol.raiseSignal(HARBOR, 0, "wrong chain");
        logs = vm.getRecordedLogs();
        vm.prank(SYSTEM_ADDR);
        monitor.react(_toRecord(logs[0], 1));
        assertEq(system.requestCount(), 0);
        assertEq(monitor.eventCount(), 0);
    }

    // ------------------------------------------------------------------ duplicates & replay

    function test_monitorProcessesEachSignalOnce() public {
        _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.warp(block.timestamp + 1);
        vm.recordLogs();
        vm.prank(deployer);
        protocol.raiseSignal(HARBOR, 0, "x");
        Vm.Log[] memory logs = vm.getRecordedLogs();
        vm.startPrank(SYSTEM_ADDR);
        monitor.react(_toRecord(logs[0], ORIGIN));
        monitor.react(_toRecord(logs[0], ORIGIN));
        vm.stopPrank();
        assertEq(system.requestCount(), 1);
        assertEq(monitor.eventCount(), 1);
    }

    function test_vaultReplayOfSameCallbackDoesNothing() public {
        uint256 id = _createRule(alice, HARBOR, 1, 5_000, 0);
        vm.warp(block.timestamp + 1);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        MockSystemContract.Request memory q = system.getRequest(0);
        proxy.deliver(q.sender, q.recipient, q.gasLimit, q.payload);
        assertEq(_safe(alice), 500e6);

        vm.recordLogs();
        (bool ok,) = proxy.deliver(q.sender, q.recipient, q.gasLimit, q.payload);
        assertTrue(ok);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bool sawDuplicate;
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics[0] == SentraVault.DuplicateIgnored.selector) sawDuplicate = true;
        }
        assertTrue(sawDuplicate);
        assertEq(_safe(alice), 500e6, "replay must not move funds twice");
        assertEq(vault.getRule(id).executionCount, 1);
        assertEq(vault.getEvent(eventId).callbacks, 2);
    }

    function test_redispatchIsSafeBecauseVaultDeduplicates() public {
        _createRule(alice, HARBOR, 1, 5_000, 0);
        vm.warp(block.timestamp + 1);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        _deliver();
        vm.prank(deployer);
        monitor.redispatch(eventId);
        _deliver();
        assertEq(_safe(alice), 500e6);
    }

    // ------------------------------------------------------------------ withdrawal limits

    function test_shareAndRuleLimitAreRespected() public {
        uint256 id = _createRule(alice, HARBOR, 1, 6_000, 250e6); // 60% capped at 250
        assertEq(vault.protectedAmount(id), 250e6);
        vm.warp(block.timestamp + 1);
        _signal(HARBOR, 0);
        _deliver();
        assertEq(_safe(alice), 250e6);
        assertEq(_active(alice), 750e6);
    }

    function test_vaultWideExecutionCap() public {
        vm.prank(deployer);
        vault.configureToken(address(usd), true, 100e6);
        _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.warp(block.timestamp + 1);
        _signal(HARBOR, 0);
        _deliver();
        assertEq(_safe(alice), 100e6);
    }

    function test_nothingToProtectIsSkipped() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.prank(alice);
        vault.withdraw(address(usd), 1_000e6, false);
        vm.warp(block.timestamp + 1);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        _deliver();
        SentraVault.Execution memory ex = vault.getExecution(eventId, id);
        assertEq(uint8(ex.status), uint8(SentraVault.ExecStatus.Skipped));
        assertEq(ex.reason, vault.REASON_NOTHING_TO_PROTECT());
    }

    // ------------------------------------------------------------------ timing, state & failures

    function test_lateCallbackFailsAndCanBeRecovered() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.warp(block.timestamp + 1);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        vm.warp(block.timestamp + 2 hours); // beyond the 1 hour deadline
        _deliver();
        SentraVault.Execution memory ex = vault.getExecution(eventId, id);
        assertEq(uint8(ex.status), uint8(SentraVault.ExecStatus.Failed));
        assertEq(ex.reason, vault.REASON_DEADLINE_PASSED());
        assertEq(_active(alice), 1_000e6, "funds untouched on failure");

        vm.prank(bob);
        vm.expectRevert(SentraVault.NotRuleOwner.selector);
        vault.recover(eventId, id);

        vm.prank(alice);
        vault.recover(eventId, id);
        assertEq(_safe(alice), 1_000e6);
        assertEq(uint8(vault.getExecution(eventId, id).status), uint8(SentraVault.ExecStatus.Recovered));

        vm.prank(alice);
        vm.expectRevert(SentraVault.NotRecoverable.selector);
        vault.recover(eventId, id);
    }

    function test_failedTransferKeepsFundsAndIsRecoverable() public {
        BlockingToken blk = new BlockingToken();
        vm.prank(deployer);
        vault.configureToken(address(blk), true, 0);
        address sink = makeAddr("sink");
        blk.mint(alice, 100e18);
        blk.setBlocked(sink, true);

        vm.startPrank(alice);
        blk.approve(address(vault), type(uint256).max);
        vault.deposit(address(blk), 100e18);
        vm.recordLogs();
        uint256 id = vault.createRule(
            address(blk), HARBOR, 1, 10_000, 0, SentraVault.Destination.CustomAddress, sink, 0
        );
        vm.stopPrank();
        _relayLogs();

        vm.warp(block.timestamp + 1);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        _deliver();
        SentraVault.Execution memory ex = vault.getExecution(eventId, id);
        assertEq(uint8(ex.status), uint8(SentraVault.ExecStatus.Failed));
        assertEq(ex.reason, vault.REASON_TRANSFER_FAILED());
        (uint256 a,) = vault.balanceOf(alice, address(blk));
        assertEq(a, 100e18);

        vm.prank(alice);
        vault.recover(eventId, id);
        (, uint256 s) = vault.balanceOf(alice, address(blk));
        assertEq(s, 100e18);
    }

    function test_ruleCreatedAfterSignalIsSkipped() public {
        // Rule A armed early so the signal produces a callback.
        _createRule(bob, HARBOR, 1, 10_000, 0);
        vm.warp(block.timestamp + 1);
        vm.recordLogs();
        vm.prank(deployer);
        uint256 seq = protocol.raiseSignal(HARBOR, 0, "x");
        Vm.Log[] memory signalLogs = vm.getRecordedLogs();

        // Alice arms a rule after the signal but before the monitor sees it (mirror reached first).
        vm.warp(block.timestamp + 5);
        uint256 late = _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.prank(SYSTEM_ADDR);
        monitor.react(_toRecord(signalLogs[0], ORIGIN));
        _deliver();

        bytes32 eventId = vault.computeEventId(HARBOR, 0, seq);
        SentraVault.Execution memory ex = vault.getExecution(eventId, late);
        assertEq(uint8(ex.status), uint8(SentraVault.ExecStatus.Skipped));
        assertEq(ex.reason, vault.REASON_CREATED_AFTER_EVENT());
        assertEq(_active(alice), 1_000e6);
        assertEq(_safe(bob), 1_000e6);
    }

    function test_expiredRuleIsSkipped() public {
        vm.recordLogs();
        vm.prank(alice);
        uint256 id = vault.createRule(
            address(usd),
            HARBOR,
            1,
            10_000,
            0,
            SentraVault.Destination.SafeBalance,
            address(0),
            uint64(block.timestamp + 1 days)
        );
        _relayLogs();
        vm.warp(block.timestamp + 2 days);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        _deliver();
        assertEq(vault.getExecution(eventId, id).reason, vault.REASON_RULE_EXPIRED());
    }

    function test_deactivatedRuleIsUntrackedAndNotExecuted() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.recordLogs();
        vm.prank(alice);
        vault.deactivateRule(id);
        _relayLogs();
        (bool tracked,,,,) = monitor.trackedRule(id);
        assertFalse(tracked);
        assertEq(vault.activeRulesForProtocol(HARBOR), 0);

        vm.warp(block.timestamp + 1);
        _signal(HARBOR, 0);
        assertEq(system.requestCount(), 0);
        assertEq(_active(alice), 1_000e6);
    }

    function test_inactiveRuleSkippedEvenIfMonitorLags() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.prank(alice);
        vault.deactivateRule(id); // not relayed: monitor still thinks it is armed
        vm.warp(block.timestamp + 1);
        (, bytes32 eventId) = _signal(HARBOR, 0);
        _deliver();
        assertEq(vault.getExecution(eventId, id).reason, vault.REASON_RULE_INACTIVE());
        assertEq(_active(alice), 1_000e6);
    }

    function test_onlyOwnerManagesRules() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.startPrank(bob);
        vm.expectRevert(SentraVault.NotRuleOwner.selector);
        vault.deactivateRule(id);
        vm.expectRevert(SentraVault.NotRuleOwner.selector);
        vault.updateRule(id, 1, 0, SentraVault.Destination.CustomAddress, bob, 0);
        vm.stopPrank();
    }

    function test_updateRuleChangesSettings() public {
        uint256 id = _createRule(alice, HARBOR, 1, 10_000, 0);
        vm.prank(alice);
        vault.updateRule(id, 2_500, 0, SentraVault.Destination.SafeBalance, address(0), 0);
        vm.warp(block.timestamp + 1);
        _signal(HARBOR, 0);
        _deliver();
        assertEq(_safe(alice), 250e6);
    }

    function test_invalidRulesRejected() public {
        vm.startPrank(alice);
        vm.expectRevert(SentraVault.InvalidRule.selector);
        vault.createRule(
            address(usd), HARBOR, 0, 10_000, 0, SentraVault.Destination.SafeBalance, address(0), 0
        );
        vm.expectRevert(SentraVault.InvalidRule.selector);
        vault.createRule(
            address(usd), HARBOR, 8, 10_000, 0, SentraVault.Destination.SafeBalance, address(0), 0
        );
        vm.expectRevert(SentraVault.InvalidRule.selector);
        vault.createRule(
            address(usd), HARBOR, 1, 10_001, 0, SentraVault.Destination.SafeBalance, address(0), 0
        );
        vm.expectRevert(SentraVault.InvalidRule.selector);
        vault.createRule(
            address(usd), HARBOR, 1, 100, 0, SentraVault.Destination.CustomAddress, address(0), 0
        );
        vm.expectRevert(SentraVault.UnsupportedToken.selector);
        vault.createRule(
            address(0xdead), HARBOR, 1, 100, 0, SentraVault.Destination.SafeBalance, address(0), 0
        );
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ funds

    function test_userCanAlwaysWithdrawAndShield() public {
        vm.startPrank(alice);
        vault.shield(address(usd), 400e6);
        vault.withdraw(address(usd), 400e6, true);
        vault.withdraw(address(usd), 600e6, false);
        vm.expectRevert(abi.encodeWithSelector(SentraVault.InsufficientBalance.selector, 1, 0));
        vault.withdraw(address(usd), 1, false);
        vm.stopPrank();
        assertEq(usd.balanceOf(alice), 10_000e6);
    }

    function test_nobodyElseCanMoveUserFunds() public {
        vm.prank(attacker);
        vm.expectRevert(abi.encodeWithSelector(SentraVault.InsufficientBalance.selector, 1, 0));
        vault.withdraw(address(usd), 1, false);
    }

    // ------------------------------------------------------------------ origin protocol

    function test_onlyGuardiansRaiseSignalsUnlessPublicDemo() public {
        vm.prank(attacker);
        vm.expectRevert(MockRiskProtocol.NotGuardian.selector);
        protocol.raiseSignal(HARBOR, 0, "x");

        vm.prank(deployer);
        protocol.setPublicDemo(true, 10 minutes);
        vm.prank(attacker);
        protocol.raiseSignal(HARBOR, 0, "x");
        vm.prank(attacker);
        vm.expectRevert(
            abi.encodeWithSelector(MockRiskProtocol.CooldownActive.selector, block.timestamp + 10 minutes)
        );
        protocol.raiseSignal(HARBOR, 0, "x");
        vm.warp(block.timestamp + 10 minutes);
        vm.prank(attacker);
        uint256 seq = protocol.raiseSignal(HARBOR, 1, "y");
        assertEq(seq, 2);
        assertEq(uint8(protocol.getProtocol(HARBOR).status), uint8(MockRiskProtocol.Status.AtRisk));
    }

    function test_unknownProtocolAndKindRejected() public {
        vm.startPrank(deployer);
        vm.expectRevert(MockRiskProtocol.UnknownProtocol.selector);
        protocol.raiseSignal(keccak256("nope"), 0, "x");
        vm.expectRevert(MockRiskProtocol.InvalidKind.selector);
        protocol.raiseSignal(HARBOR, 3, "x");
        vm.stopPrank();
    }

    function test_faucetCooldown() public {
        vm.prank(alice);
        vm.expectRevert();
        usd.claim();
    }
}
