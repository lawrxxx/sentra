// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";
import { IReactive } from "@reactive/src/interfaces/IReactive.sol";
import { AbstractReactive } from "@reactive/src/base/AbstractReactive.sol";

/// @title SentraMonitor
/// @notice Reactive contract for Sentra (Reactive Lasna). It:
///         1. watches MockRiskProtocol on the origin chain for RiskSignal events;
///         2. mirrors which protection rules are armed by watching SentraVault's RuleActivated and
///            RuleDeactivated events on the destination chain;
///         3. when a signal arrives, matches it against armed rules, refuses duplicates and requests a
///            callback to SentraVault through the Reactive Network system contract.
/// @dev Written against the Reactive Omni interface (system contract 0x8888...8888, requestCallbackV_1_0).
contract SentraMonitor is AbstractReactive {
    // ------------------------------------------------------------------ event signatures

    uint256 public constant RISK_SIGNAL_TOPIC = uint256(keccak256("RiskSignal(bytes32,uint8,uint256,uint256,string)"));
    uint256 public constant RULE_ACTIVATED_TOPIC =
        uint256(keccak256("RuleActivated(uint256,bytes32,address,uint8)"));
    uint256 public constant RULE_DEACTIVATED_TOPIC = uint256(keccak256("RuleDeactivated(uint256,bytes32,address)"));

    uint8 public constant KIND_COUNT = 3;
    uint256 public constant MAX_RULES_PER_PROTOCOL = 64;
    uint256 public constant RULES_PER_CALLBACK = 8;

    // ------------------------------------------------------------------ types

    struct TrackedRule {
        bytes32 protocolId;
        uint8 triggerMask;
        uint32 indexPlusOne;
        uint64 trackedAt;
        uint64 trackedBlock;
    }

    struct Dispatch {
        bytes32 protocolId;
        uint8 kind;
        uint64 sequence;
        uint64 originTimestamp;
        uint64 originBlock;
        uint64 handledAt;
        uint64 handledBlock;
        uint32 matchedRules;
        uint32 callbacks;
    }

    // ------------------------------------------------------------------ events

    event RuleTracked(uint256 indexed ruleId, bytes32 indexed protocolId, uint8 triggerMask);
    event RuleUntracked(uint256 indexed ruleId, bytes32 indexed protocolId);
    event SignalObserved(
        bytes32 indexed eventId, bytes32 indexed protocolId, uint256 indexed sequence, uint8 kind, uint256 matchedRules
    );
    event ProtectionRequested(bytes32 indexed eventId, uint256 indexed batch, uint256[] ruleIds, uint64 gasLimit);
    event DuplicateSignalIgnored(bytes32 indexed eventId);
    event VaultSet(address indexed vault);
    event CallbackGasLimitSet(uint64 gasLimit);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // ------------------------------------------------------------------ errors

    error NotOwner();
    error ZeroAddress();
    error VaultAlreadySet();
    error UnknownEvent();
    error OutOfRange();

    // ------------------------------------------------------------------ state

    uint256 public immutable ORIGIN_CHAIN_ID;
    address public immutable ORIGIN_CONTRACT;
    uint256 public immutable DESTINATION_CHAIN_ID;

    address public owner;
    address public vault;
    uint64 public callbackGasLimit = 2_000_000;

    mapping(uint256 => TrackedRule) private _tracked;
    mapping(bytes32 => uint256[]) private _protocolRules;
    mapping(bytes32 => Dispatch) private _dispatches;
    bytes32[] private _eventIds;

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    /// @param originChainId_ Chain id of MockRiskProtocol (1301, Unichain Sepolia).
    /// @param originContract_ MockRiskProtocol address.
    /// @param destinationChainId_ Chain id of SentraVault (84532, Base Sepolia).
    constructor(uint256 originChainId_, address originContract_, uint256 destinationChainId_) payable {
        if (originContract_ == address(0)) revert ZeroAddress();
        ORIGIN_CHAIN_ID = originChainId_;
        ORIGIN_CONTRACT = originContract_;
        DESTINATION_CHAIN_ID = destinationChainId_;
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);

        SYSTEM.subscribe(
            originChainId_, originContract_, RISK_SIGNAL_TOPIC, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
    }

    // ================================================================== admin

    /// @notice Set the vault once it is deployed (it needs this contract's address first) and start
    ///         mirroring its rule registry.
    function setVault(address vault_) external onlyOwner {
        if (vault_ == address(0)) revert ZeroAddress();
        if (vault != address(0)) revert VaultAlreadySet();
        vault = vault_;
        SYSTEM.subscribe(
            DESTINATION_CHAIN_ID, vault_, RULE_ACTIVATED_TOPIC, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            DESTINATION_CHAIN_ID, vault_, RULE_DEACTIVATED_TOPIC, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE
        );
        emit VaultSet(vault_);
    }

    function setCallbackGasLimit(uint64 gasLimit) external onlyOwner {
        if (gasLimit < 300_000 || gasLimit > 10_000_000) revert OutOfRange();
        callbackGasLimit = gasLimit;
        emit CallbackGasLimitSet(gasLimit);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Re-request protection callbacks for a signal that was already observed, for example after the
    ///         vault ran out of callback funds. The vault ignores rules it has already handled for this event.
    function redispatch(bytes32 eventId) external onlyOwner {
        Dispatch storage d = _dispatches[eventId];
        if (d.handledAt == 0) revert UnknownEvent();
        _dispatch(eventId, d);
    }

    /// @notice Settle any outstanding debt to the system contract from this contract's balance.
    function coverDebt() external {
        _coverDebt();
    }

    // ================================================================== reactive entry point

    /// @inheritdoc IReactive
    function react(LogRecord calldata log_) external onlySystem {
        if (
            log_.chainId == ORIGIN_CHAIN_ID && log_.contractAddress == ORIGIN_CONTRACT
                && log_.topic0 == RISK_SIGNAL_TOPIC && log_.opCode == 4
        ) {
            _onRiskSignal(log_);
        } else if (log_.chainId == DESTINATION_CHAIN_ID && log_.contractAddress == vault && vault != address(0)) {
            if (log_.topic0 == RULE_ACTIVATED_TOPIC && log_.opCode == 4) {
                _track(log_.topic1, bytes32(log_.topic2), abi.decode(log_.data, (uint8)));
            } else if (log_.topic0 == RULE_DEACTIVATED_TOPIC && log_.opCode == 4) {
                _untrack(log_.topic1);
            }
        }
        // Anything else falls through without reverting (reverts are still billed).
    }

    // ================================================================== internal

    function _onRiskSignal(LogRecord calldata log_) internal {
        bytes32 protocolId = bytes32(log_.topic1);
        uint256 kindWord = log_.topic2;
        uint256 sequence = log_.topic3;
        if (kindWord >= KIND_COUNT) return;
        uint8 kind = uint8(kindWord);

        bytes32 eventId = computeEventId(protocolId, kind, sequence);
        Dispatch storage d = _dispatches[eventId];
        if (d.handledAt != 0) {
            emit DuplicateSignalIgnored(eventId);
            return;
        }

        (uint256 originTimestamp,) = abi.decode(log_.data, (uint256, string));
        d.protocolId = protocolId;
        d.kind = kind;
        d.sequence = uint64(sequence);
        d.originTimestamp = uint64(originTimestamp);
        d.originBlock = uint64(log_.blockNumber);
        d.handledAt = uint64(block.timestamp);
        d.handledBlock = uint64(block.number);
        _eventIds.push(eventId);

        _dispatch(eventId, d);
    }

    function _dispatch(bytes32 eventId, Dispatch storage d) internal {
        uint256[] storage all = _protocolRules[d.protocolId];
        uint8 bit = uint8(1) << d.kind;

        uint256[] memory matched = new uint256[](all.length);
        uint256 n;
        for (uint256 i = 0; i < all.length; i++) {
            if (_tracked[all[i]].triggerMask & bit != 0) matched[n++] = all[i];
        }
        d.matchedRules = uint32(n);
        emit SignalObserved(eventId, d.protocolId, d.sequence, d.kind, n);
        if (n == 0) return;

        uint256 batch;
        for (uint256 start = 0; start < n; start += RULES_PER_CALLBACK) {
            uint256 end = start + RULES_PER_CALLBACK > n ? n : start + RULES_PER_CALLBACK;
            uint256[] memory ids = new uint256[](end - start);
            for (uint256 j = start; j < end; j++) {
                ids[j - start] = matched[j];
            }

            bytes memory payload = abi.encodeWithSignature(
                "onRiskSignal(address,bytes32,uint8,uint256,uint256,bytes32,uint256[])",
                address(0), // replaced by Reactive Network with this contract's address
                d.protocolId,
                d.kind,
                uint256(d.sequence),
                uint256(d.originTimestamp),
                eventId,
                ids
            );
            SYSTEM.requestCallbackV_1_0(
                ISystemContract.CallbackConfiguration_V_1_0({
                    chainId: DESTINATION_CHAIN_ID, recipient: vault, gasLimit: callbackGasLimit, payload: payload
                })
            );
            emit ProtectionRequested(eventId, batch, ids, callbackGasLimit);
            batch++;
        }
        d.callbacks += uint32(batch);
    }

    function _track(uint256 ruleId, bytes32 protocolId, uint8 mask) internal {
        TrackedRule storage t = _tracked[ruleId];
        if (t.indexPlusOne != 0) return; // already tracked
        uint256[] storage list = _protocolRules[protocolId];
        if (list.length >= MAX_RULES_PER_PROTOCOL) return;
        list.push(ruleId);
        t.protocolId = protocolId;
        t.triggerMask = mask;
        t.indexPlusOne = uint32(list.length);
        t.trackedAt = uint64(block.timestamp);
        t.trackedBlock = uint64(block.number);
        emit RuleTracked(ruleId, protocolId, mask);
    }

    function _untrack(uint256 ruleId) internal {
        TrackedRule storage t = _tracked[ruleId];
        if (t.indexPlusOne == 0) return;
        bytes32 protocolId = t.protocolId;
        uint256[] storage list = _protocolRules[protocolId];
        uint256 idx = t.indexPlusOne - 1;
        uint256 last = list[list.length - 1];
        list[idx] = last;
        _tracked[last].indexPlusOne = uint32(idx + 1);
        list.pop();
        delete _tracked[ruleId];
        emit RuleUntracked(ruleId, protocolId);
    }

    // ================================================================== views

    function computeEventId(bytes32 protocolId, uint8 kind, uint256 sequence) public view returns (bytes32) {
        return keccak256(abi.encode(ORIGIN_CHAIN_ID, ORIGIN_CONTRACT, protocolId, kind, sequence));
    }

    function trackedRule(uint256 ruleId)
        external
        view
        returns (bool tracked, bytes32 protocolId, uint8 mask, uint64 at, uint64 atBlock)
    {
        TrackedRule storage t = _tracked[ruleId];
        return (t.indexPlusOne != 0, t.protocolId, t.triggerMask, t.trackedAt, t.trackedBlock);
    }

    function rulesForProtocol(bytes32 protocolId) external view returns (uint256[] memory) {
        return _protocolRules[protocolId];
    }

    function getDispatch(bytes32 eventId) external view returns (Dispatch memory) {
        return _dispatches[eventId];
    }

    function eventCount() external view returns (uint256) {
        return _eventIds.length;
    }

    function eventIdAt(uint256 index) external view returns (bytes32) {
        return _eventIds[index];
    }
}
