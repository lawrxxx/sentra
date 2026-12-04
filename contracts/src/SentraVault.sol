// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { IPayable } from "@reactive/src/interfaces/IPayable.sol";
import { AbstractCallback } from "@reactive/src/base/AbstractCallback.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import { SafeCast } from "@openzeppelin/contracts/utils/math/SafeCast.sol";

/// @title SentraVault
/// @notice Destination contract for Sentra (Base Sepolia). Holds users' test tokens, stores their protection
///         rules and executes protective actions when an authenticated Reactive Network callback arrives.
/// @dev Each user balance has two parts:
///      - active: funds exposed to the protocols the user is watching;
///      - safe:   funds that protection (or the user) has moved out of harm's way.
///      A protective action can only ever move a user's own active funds to their own safe balance,
///      their own wallet, or an address they set on the rule themselves.
contract SentraVault is AbstractCallback, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ------------------------------------------------------------------ types

    enum Destination {
        SafeBalance,
        Wallet,
        CustomAddress
    }

    enum RuleStatus {
        None,
        Active,
        Inactive
    }

    enum ExecStatus {
        None,
        Completed,
        Failed,
        Skipped,
        Recovered
    }

    /// @dev Reason codes recorded on executions.
    uint8 public constant REASON_NONE = 0;
    uint8 public constant REASON_NOT_MATCHING = 1;
    uint8 public constant REASON_RULE_INACTIVE = 2;
    uint8 public constant REASON_CREATED_AFTER_EVENT = 3;
    uint8 public constant REASON_RULE_EXPIRED = 4;
    uint8 public constant REASON_NOTHING_TO_PROTECT = 5;
    uint8 public constant REASON_DEADLINE_PASSED = 6;
    uint8 public constant REASON_TRANSFER_FAILED = 7;
    uint8 public constant REASON_UNKNOWN_RULE = 8;

    struct Rule {
        address owner;
        address token;
        bytes32 protocolId;
        uint8 triggerMask;
        uint16 shareBps;
        Destination destKind;
        RuleStatus status;
        address destination;
        uint128 maxAmount;
        uint64 createdAt;
        uint64 expiresAt;
        uint64 createdBlock;
        uint64 updatedAt;
        uint32 executionCount;
    }

    struct Execution {
        ExecStatus status;
        uint8 reason;
        uint128 amount;
        uint64 executedAt;
        uint64 blockNumber;
        uint64 latency;
    }

    struct EventRecord {
        bytes32 protocolId;
        uint8 kind;
        uint64 sequence;
        uint64 originTimestamp;
        uint64 firstReceivedAt;
        uint64 firstReceivedBlock;
        uint32 callbacks;
    }

    struct Balance {
        uint256 active;
        uint256 safe;
    }

    // ------------------------------------------------------------------ events

    event Deposited(address indexed owner, address indexed token, uint256 amount);
    event Withdrawn(address indexed owner, address indexed token, uint256 amount, bool fromSafe);
    event Shielded(address indexed owner, address indexed token, uint256 amount);
    event Unshielded(address indexed owner, address indexed token, uint256 amount);

    /// @notice Mirrored by the reactive monitor: a rule is now armed for `protocolId`.
    event RuleActivated(uint256 indexed ruleId, bytes32 indexed protocolId, address indexed owner, uint8 triggerMask);
    /// @notice Mirrored by the reactive monitor: a rule is no longer armed.
    event RuleDeactivated(uint256 indexed ruleId, bytes32 indexed protocolId, address indexed owner);
    event RuleUpdated(
        uint256 indexed ruleId,
        address indexed owner,
        uint16 shareBps,
        uint128 maxAmount,
        uint64 expiresAt,
        Destination destKind,
        address destination
    );

    event ProtectionCallbackReceived(
        bytes32 indexed eventId, bytes32 indexed protocolId, uint256 indexed sequence, uint256 rules, uint256 latency
    );
    event ProtectionExecuted(
        bytes32 indexed eventId,
        uint256 indexed ruleId,
        address indexed owner,
        address token,
        uint256 amount,
        Destination destKind,
        address destination,
        uint256 latency
    );
    event ProtectionFailed(bytes32 indexed eventId, uint256 indexed ruleId, address indexed owner, uint8 reason);
    event ProtectionSkipped(bytes32 indexed eventId, uint256 indexed ruleId, address indexed owner, uint8 reason);
    event DuplicateIgnored(bytes32 indexed eventId, uint256 indexed ruleId);
    event ProtectionRecovered(bytes32 indexed eventId, uint256 indexed ruleId, address indexed owner, uint256 amount);

    event TokenConfigured(address indexed token, bool supported, uint256 executionCap);
    event MaxCallbackDelaySet(uint256 seconds_);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // ------------------------------------------------------------------ errors

    error NotOwner();
    error UnsupportedToken();
    error ZeroAmount();
    error InsufficientBalance(uint256 requested, uint256 available);
    error InvalidRule();
    error NotRuleOwner();
    error RuleNotActive();
    error TooManyRules();
    error InvalidEventId();
    error InvalidTimestamp();
    error BatchTooLarge();
    error NotRecoverable();
    error ZeroAddress();
    error OutOfRange();

    // ------------------------------------------------------------------ constants & config

    uint8 public constant KIND_COUNT = 3;
    uint256 public constant MAX_ACTIVE_RULES_PER_PROTOCOL = 64;
    uint256 public constant MAX_RULES_PER_CALLBACK = 16;
    uint256 public constant MAX_CLOCK_SKEW = 5 minutes;

    /// @notice Chain and contract whose risk signals this vault accepts (Unichain Sepolia mock protocol).
    uint256 public immutable ORIGIN_CHAIN_ID;
    address public immutable ORIGIN_CONTRACT;

    address public owner;

    /// @notice A protection callback that arrives later than this after the origin event is refused.
    uint256 public maxCallbackDelay = 1 hours;

    mapping(address => bool) public supportedToken;
    /// @notice Upper bound on what a single protective action may move for a token (0 = no vault-wide cap).
    mapping(address => uint256) public executionCap;

    mapping(address => mapping(address => Balance)) private _balances;
    Rule[] private _rules;
    mapping(address => uint256[]) private _rulesOf;
    mapping(bytes32 => uint256) public activeRulesForProtocol;

    mapping(bytes32 => mapping(uint256 => Execution)) private _executions;
    mapping(uint256 => bytes32[]) private _ruleEvents;
    mapping(bytes32 => EventRecord) private _events;
    bytes32[] private _eventIds;

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    /// @param callbackProxy_ Reactive Network callback proxy on this chain.
    /// @param monitor_ Address of the SentraMonitor reactive contract on Reactive Lasna.
    /// @param originChainId_ Chain id of the risk protocol (1301).
    /// @param originContract_ Address of MockRiskProtocol.
    constructor(IPayable callbackProxy_, address monitor_, uint256 originChainId_, address originContract_)
        payable
        AbstractCallback(callbackProxy_, monitor_)
    {
        if (address(callbackProxy_) == address(0) || monitor_ == address(0) || originContract_ == address(0)) {
            revert ZeroAddress();
        }
        ORIGIN_CHAIN_ID = originChainId_;
        ORIGIN_CONTRACT = originContract_;
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ================================================================== funds

    function deposit(address token, uint256 amount) external nonReentrant {
        if (!supportedToken[token]) revert UnsupportedToken();
        if (amount == 0) revert ZeroAmount();
        uint256 before = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = IERC20(token).balanceOf(address(this)) - before;
        _balances[msg.sender][token].active += received;
        emit Deposited(msg.sender, token, received);
    }

    /// @notice Withdraw to your own wallet. Always available to the owner of the funds.
    function withdraw(address token, uint256 amount, bool fromSafe) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Balance storage b = _balances[msg.sender][token];
        if (fromSafe) {
            if (b.safe < amount) revert InsufficientBalance(amount, b.safe);
            b.safe -= amount;
        } else {
            if (b.active < amount) revert InsufficientBalance(amount, b.active);
            b.active -= amount;
        }
        IERC20(token).safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, token, amount, fromSafe);
    }

    /// @notice Move your own active funds to your safe balance yourself (also the manual recovery path).
    function shield(address token, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Balance storage b = _balances[msg.sender][token];
        if (b.active < amount) revert InsufficientBalance(amount, b.active);
        b.active -= amount;
        b.safe += amount;
        emit Shielded(msg.sender, token, amount);
    }

    /// @notice Return funds from your safe balance to your active balance.
    function unshield(address token, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Balance storage b = _balances[msg.sender][token];
        if (b.safe < amount) revert InsufficientBalance(amount, b.safe);
        b.safe -= amount;
        b.active += amount;
        emit Unshielded(msg.sender, token, amount);
    }

    // ================================================================== rules

    /// @notice Create and arm a protection rule.
    /// @param token Token whose active balance this rule protects.
    /// @param protocolId Protocol to watch (from MockRiskProtocol).
    /// @param triggerMask Bit set of signal kinds that trigger the rule.
    /// @param shareBps Share of the active balance to move, in basis points (1-10000).
    /// @param maxAmount Withdrawal limit per protective action (0 = no rule-level limit).
    /// @param destKind Where protected funds go.
    /// @param destination Recipient when destKind is CustomAddress; ignored otherwise.
    /// @param expiresAt Timestamp after which events no longer trigger this rule (0 = never).
    function createRule(
        address token,
        bytes32 protocolId,
        uint8 triggerMask,
        uint16 shareBps,
        uint128 maxAmount,
        Destination destKind,
        address destination,
        uint64 expiresAt
    ) external nonReentrant returns (uint256 ruleId) {
        if (!supportedToken[token]) revert UnsupportedToken();
        if (protocolId == bytes32(0)) revert InvalidRule();
        if (triggerMask == 0 || triggerMask >= (1 << KIND_COUNT)) revert InvalidRule();
        _validateSettings(shareBps, destKind, destination, expiresAt);
        if (activeRulesForProtocol[protocolId] >= MAX_ACTIVE_RULES_PER_PROTOCOL) revert TooManyRules();

        _rules.push(
            Rule({
                owner: msg.sender,
                token: token,
                protocolId: protocolId,
                triggerMask: triggerMask,
                shareBps: shareBps,
                destKind: destKind,
                status: RuleStatus.Active,
                destination: destKind == Destination.CustomAddress ? destination : address(0),
                maxAmount: maxAmount,
                createdAt: uint64(block.timestamp),
                expiresAt: expiresAt,
                createdBlock: uint64(block.number),
                updatedAt: uint64(block.timestamp),
                executionCount: 0
            })
        );
        ruleId = _rules.length;
        _rulesOf[msg.sender].push(ruleId);
        activeRulesForProtocol[protocolId] += 1;

        emit RuleActivated(ruleId, protocolId, msg.sender, triggerMask);
    }

    /// @notice Change the supported settings of an active rule. Protocol, trigger and token are fixed.
    function updateRule(
        uint256 ruleId,
        uint16 shareBps,
        uint128 maxAmount,
        Destination destKind,
        address destination,
        uint64 expiresAt
    ) external nonReentrant {
        Rule storage r = _ownedRule(ruleId);
        if (r.status != RuleStatus.Active) revert RuleNotActive();
        _validateSettings(shareBps, destKind, destination, expiresAt);
        r.shareBps = shareBps;
        r.maxAmount = maxAmount;
        r.destKind = destKind;
        r.destination = destKind == Destination.CustomAddress ? destination : address(0);
        r.expiresAt = expiresAt;
        r.updatedAt = uint64(block.timestamp);
        emit RuleUpdated(ruleId, msg.sender, shareBps, maxAmount, expiresAt, destKind, r.destination);
    }

    function deactivateRule(uint256 ruleId) external nonReentrant {
        Rule storage r = _ownedRule(ruleId);
        if (r.status != RuleStatus.Active) revert RuleNotActive();
        r.status = RuleStatus.Inactive;
        r.updatedAt = uint64(block.timestamp);
        activeRulesForProtocol[r.protocolId] -= 1;
        emit RuleDeactivated(ruleId, r.protocolId, msg.sender);
    }

    // ================================================================== reactive callback

    /// @notice Protective action entry point, called by the Reactive Network callback proxy.
    /// @param rvmSender Overwritten by Reactive Network with the requesting reactive contract's address.
    /// @param protocolId Protocol that raised the signal.
    /// @param kind Signal kind.
    /// @param sequence Origin signal sequence number.
    /// @param originTimestamp Origin block timestamp of the signal.
    /// @param eventId Identifier computed by the monitor; must match this vault's own computation.
    /// @param ruleIds Rules the monitor matched against the signal.
    function onRiskSignal(
        address rvmSender,
        bytes32 protocolId,
        uint8 kind,
        uint256 sequence,
        uint256 originTimestamp,
        bytes32 eventId,
        uint256[] calldata ruleIds
    ) external onlyServiceProvider onlyCallbackSender(rvmSender) nonReentrant {
        if (eventId != computeEventId(protocolId, kind, sequence)) revert InvalidEventId();
        if (originTimestamp == 0 || originTimestamp > block.timestamp + MAX_CLOCK_SKEW) revert InvalidTimestamp();
        if (ruleIds.length > MAX_RULES_PER_CALLBACK) revert BatchTooLarge();

        uint256 latency = block.timestamp > originTimestamp ? block.timestamp - originTimestamp : 0;

        EventRecord storage ev = _events[eventId];
        if (ev.firstReceivedAt == 0) {
            ev.protocolId = protocolId;
            ev.kind = kind;
            ev.sequence = uint64(sequence);
            ev.originTimestamp = uint64(originTimestamp);
            ev.firstReceivedAt = uint64(block.timestamp);
            ev.firstReceivedBlock = uint64(block.number);
            _eventIds.push(eventId);
        }
        ev.callbacks += 1;
        emit ProtectionCallbackReceived(eventId, protocolId, sequence, ruleIds.length, latency);

        bool late = latency > maxCallbackDelay;
        for (uint256 i = 0; i < ruleIds.length; i++) {
            _executeRule(eventId, ruleIds[i], protocolId, kind, originTimestamp, latency, late);
        }
    }

    function _executeRule(
        bytes32 eventId,
        uint256 ruleId,
        bytes32 protocolId,
        uint8 kind,
        uint256 originTimestamp,
        uint256 latency,
        bool late
    ) internal {
        Execution storage ex = _executions[eventId][ruleId];
        if (ex.status != ExecStatus.None) {
            emit DuplicateIgnored(eventId, ruleId);
            return;
        }
        if (ruleId == 0 || ruleId > _rules.length) {
            _skip(ex, eventId, ruleId, address(0), REASON_UNKNOWN_RULE, latency);
            return;
        }

        Rule storage r = _rules[ruleId - 1];
        _ruleEvents[ruleId].push(eventId);

        if (r.protocolId != protocolId || (r.triggerMask & (uint8(1) << kind)) == 0) {
            return _skip(ex, eventId, ruleId, r.owner, REASON_NOT_MATCHING, latency);
        }
        if (r.status != RuleStatus.Active) return _skip(ex, eventId, ruleId, r.owner, REASON_RULE_INACTIVE, latency);
        if (r.createdAt > originTimestamp) {
            return _skip(ex, eventId, ruleId, r.owner, REASON_CREATED_AFTER_EVENT, latency);
        }
        if (r.expiresAt != 0 && originTimestamp > r.expiresAt) {
            return _skip(ex, eventId, ruleId, r.owner, REASON_RULE_EXPIRED, latency);
        }
        if (late) return _fail(ex, eventId, ruleId, r.owner, REASON_DEADLINE_PASSED, latency);

        uint256 amount = protectedAmount(ruleId);
        if (amount == 0) return _skip(ex, eventId, ruleId, r.owner, REASON_NOTHING_TO_PROTECT, latency);

        Balance storage b = _balances[r.owner][r.token];
        b.active -= amount;

        if (r.destKind == Destination.SafeBalance) {
            b.safe += amount;
        } else {
            address to = r.destKind == Destination.Wallet ? r.owner : r.destination;
            if (!IERC20(r.token).trySafeTransfer(to, amount)) {
                b.active += amount;
                return _fail(ex, eventId, ruleId, r.owner, REASON_TRANSFER_FAILED, latency);
            }
        }

        ex.status = ExecStatus.Completed;
        ex.amount = SafeCast.toUint128(amount);
        ex.executedAt = uint64(block.timestamp);
        ex.blockNumber = uint64(block.number);
        ex.latency = uint64(latency);
        r.executionCount += 1;

        emit ProtectionExecuted(
            eventId,
            ruleId,
            r.owner,
            r.token,
            amount,
            r.destKind,
            r.destKind == Destination.Wallet ? r.owner : r.destination,
            latency
        );
    }

    function _skip(Execution storage ex, bytes32 eventId, uint256 ruleId, address owner_, uint8 reason, uint256 latency)
        internal
    {
        ex.status = ExecStatus.Skipped;
        ex.reason = reason;
        ex.executedAt = uint64(block.timestamp);
        ex.blockNumber = uint64(block.number);
        ex.latency = uint64(latency);
        emit ProtectionSkipped(eventId, ruleId, owner_, reason);
    }

    function _fail(Execution storage ex, bytes32 eventId, uint256 ruleId, address owner_, uint8 reason, uint256 latency)
        internal
    {
        ex.status = ExecStatus.Failed;
        ex.reason = reason;
        ex.executedAt = uint64(block.timestamp);
        ex.blockNumber = uint64(block.number);
        ex.latency = uint64(latency);
        emit ProtectionFailed(eventId, ruleId, owner_, reason);
    }

    /// @notice After a failed protective action, move the amount the rule would have protected into your
    ///         safe balance. Never sends funds out of the vault.
    function recover(bytes32 eventId, uint256 ruleId) external nonReentrant returns (uint256 amount) {
        Rule storage r = _ownedRule(ruleId);
        Execution storage ex = _executions[eventId][ruleId];
        if (ex.status != ExecStatus.Failed) revert NotRecoverable();

        amount = protectedAmount(ruleId);
        if (amount == 0) revert ZeroAmount();
        Balance storage b = _balances[r.owner][r.token];
        b.active -= amount;
        b.safe += amount;

        ex.status = ExecStatus.Recovered;
        ex.amount = SafeCast.toUint128(amount);
        ex.executedAt = uint64(block.timestamp);
        ex.blockNumber = uint64(block.number);
        emit ProtectionRecovered(eventId, ruleId, msg.sender, amount);
    }

    // ================================================================== admin

    function configureToken(address token, bool supported, uint256 cap) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        supportedToken[token] = supported;
        executionCap[token] = cap;
        emit TokenConfigured(token, supported, cap);
    }

    function setMaxCallbackDelay(uint256 seconds_) external onlyOwner {
        if (seconds_ < 1 minutes || seconds_ > 1 days) revert OutOfRange();
        maxCallbackDelay = seconds_;
        emit MaxCallbackDelaySet(seconds_);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Settle any callback debt to the proxy from this contract's ETH balance.
    function coverDebt() external {
        _coverDebt();
    }

    // ================================================================== views

    /// @notice Identifier binding a signal to its origin chain, contract, protocol, kind and sequence.
    function computeEventId(bytes32 protocolId, uint8 kind, uint256 sequence) public view returns (bytes32) {
        return keccak256(abi.encode(ORIGIN_CHAIN_ID, ORIGIN_CONTRACT, protocolId, kind, sequence));
    }

    /// @notice Amount a rule would move right now, after its share, its own limit and the vault-wide cap.
    function protectedAmount(uint256 ruleId) public view returns (uint256 amount) {
        if (ruleId == 0 || ruleId > _rules.length) return 0;
        Rule storage r = _rules[ruleId - 1];
        amount = (_balances[r.owner][r.token].active * r.shareBps) / 10_000;
        if (r.maxAmount != 0 && amount > r.maxAmount) amount = r.maxAmount;
        uint256 cap = executionCap[r.token];
        if (cap != 0 && amount > cap) amount = cap;
    }

    function balanceOf(address account, address token) external view returns (uint256 active, uint256 safe) {
        Balance storage b = _balances[account][token];
        return (b.active, b.safe);
    }

    function ruleCount() external view returns (uint256) {
        return _rules.length;
    }

    function getRule(uint256 ruleId) external view returns (Rule memory) {
        if (ruleId == 0 || ruleId > _rules.length) revert InvalidRule();
        return _rules[ruleId - 1];
    }

    function rulesOf(address account) external view returns (uint256[] memory) {
        return _rulesOf[account];
    }

    function ruleEvents(uint256 ruleId) external view returns (bytes32[] memory) {
        return _ruleEvents[ruleId];
    }

    function getExecution(bytes32 eventId, uint256 ruleId) external view returns (Execution memory) {
        return _executions[eventId][ruleId];
    }

    function getEvent(bytes32 eventId) external view returns (EventRecord memory) {
        return _events[eventId];
    }

    function eventCount() external view returns (uint256) {
        return _eventIds.length;
    }

    function eventIdAt(uint256 index) external view returns (bytes32) {
        return _eventIds[index];
    }

    function callbackProxy() external view returns (address) {
        return address(_SERVICE_PROVIDER);
    }

    function monitor() external view returns (address) {
        return _CALLBACK_SENDER;
    }

    // ================================================================== internal

    function _ownedRule(uint256 ruleId) internal view returns (Rule storage r) {
        if (ruleId == 0 || ruleId > _rules.length) revert InvalidRule();
        r = _rules[ruleId - 1];
        if (r.owner != msg.sender) revert NotRuleOwner();
    }

    function _validateSettings(uint16 shareBps, Destination destKind, address destination, uint64 expiresAt)
        internal
        view
    {
        if (shareBps == 0 || shareBps > 10_000) revert InvalidRule();
        if (destKind == Destination.CustomAddress && destination == address(0)) revert InvalidRule();
        if (destKind == Destination.CustomAddress && destination == address(this)) revert InvalidRule();
        if (expiresAt != 0 && expiresAt <= block.timestamp) revert InvalidRule();
    }
}
