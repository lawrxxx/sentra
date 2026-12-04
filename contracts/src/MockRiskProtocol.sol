// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title MockRiskProtocol
/// @notice Origin contract for Sentra (Unichain Sepolia). It stands in for real DeFi protocols on testnet:
///         each listed protocol has a status, and authorised guardians can raise a risk signal that
///         Sentra's reactive monitor watches for. It holds no funds.
/// @dev Every signal carries a globally unique, strictly increasing sequence number and the origin
///      block timestamp, so the destination can identify the event and measure end-to-end latency.
contract MockRiskProtocol {
    /// @notice Kinds of risk signal. Values are used as bit positions in protection rule trigger masks.
    uint8 public constant SIGNAL_EMERGENCY_MODE = 0;
    uint8 public constant SIGNAL_WITHDRAWALS_PAUSED = 1;
    uint8 public constant SIGNAL_EXPLOIT_REPORTED = 2;
    uint8 public constant SIGNAL_KIND_COUNT = 3;

    enum Status {
        Unlisted,
        Normal,
        AtRisk
    }

    struct Protocol {
        string name;
        Status status;
        uint64 lastSignalAt;
        uint256 lastSequence;
        uint8 lastKind;
    }

    struct Signal {
        bytes32 protocolId;
        uint8 kind;
        uint64 timestamp;
        uint64 blockNumber;
        address raisedBy;
    }

    /// @notice Emitted when a protocol raises a risk signal. This is the event Sentra subscribes to.
    /// @param protocolId Identifier of the affected protocol.
    /// @param kind Signal kind (see SIGNAL_* constants).
    /// @param sequence Globally unique, strictly increasing signal number.
    /// @param timestamp Origin block timestamp, used for deadlines and latency measurement.
    /// @param note Human readable context.
    event RiskSignal(
        bytes32 indexed protocolId, uint8 indexed kind, uint256 indexed sequence, uint256 timestamp, string note
    );

    event ProtocolListed(bytes32 indexed protocolId, string name);
    event ProtocolRestored(bytes32 indexed protocolId, uint256 timestamp);
    event GuardianSet(address indexed guardian, bool allowed);
    event PublicDemoSet(bool enabled, uint256 cooldown);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error NotGuardian();
    error UnknownProtocol();
    error AlreadyListed();
    error InvalidKind();
    error CooldownActive(uint256 availableAt);
    error NotAtRisk();
    error ZeroAddress();

    address public owner;
    mapping(address => bool) public guardians;

    /// @notice When enabled, any address may raise signals (rate limited per protocol). Testnet only.
    bool public publicDemo;
    uint256 public demoCooldown;

    uint256 public sequence;
    bytes32[] private _protocolIds;
    mapping(bytes32 => Protocol) private _protocols;
    mapping(uint256 => Signal) private _signals;

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor() {
        owner = msg.sender;
        guardians[msg.sender] = true;
        emit OwnershipTransferred(address(0), msg.sender);
        emit GuardianSet(msg.sender, true);
    }

    // ---------------------------------------------------------------- admin

    function listProtocol(bytes32 protocolId, string calldata name) external onlyOwner {
        if (_protocols[protocolId].status != Status.Unlisted) revert AlreadyListed();
        _protocols[protocolId].name = name;
        _protocols[protocolId].status = Status.Normal;
        _protocolIds.push(protocolId);
        emit ProtocolListed(protocolId, name);
    }

    function setGuardian(address guardian, bool allowed) external onlyOwner {
        if (guardian == address(0)) revert ZeroAddress();
        guardians[guardian] = allowed;
        emit GuardianSet(guardian, allowed);
    }

    function setPublicDemo(bool enabled, uint256 cooldown) external onlyOwner {
        publicDemo = enabled;
        demoCooldown = cooldown;
        emit PublicDemoSet(enabled, cooldown);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    // ---------------------------------------------------------------- signals

    /// @notice Raise a risk signal for a protocol.
    function raiseSignal(bytes32 protocolId, uint8 kind, string calldata note) external returns (uint256 seq) {
        Protocol storage p = _protocols[protocolId];
        if (p.status == Status.Unlisted) revert UnknownProtocol();
        if (kind >= SIGNAL_KIND_COUNT) revert InvalidKind();

        if (!guardians[msg.sender]) {
            if (!publicDemo) revert NotGuardian();
            uint256 availableAt = uint256(p.lastSignalAt) + demoCooldown;
            if (p.lastSignalAt != 0 && block.timestamp < availableAt) revert CooldownActive(availableAt);
        }

        seq = ++sequence;
        p.status = Status.AtRisk;
        p.lastSignalAt = uint64(block.timestamp);
        p.lastSequence = seq;
        p.lastKind = kind;
        _signals[seq] = Signal({
            protocolId: protocolId,
            kind: kind,
            timestamp: uint64(block.timestamp),
            blockNumber: uint64(block.number),
            raisedBy: msg.sender
        });

        emit RiskSignal(protocolId, kind, seq, block.timestamp, note);
    }

    /// @notice Return a protocol to normal operation. Does not emit a risk signal.
    function restore(bytes32 protocolId) external {
        Protocol storage p = _protocols[protocolId];
        if (p.status == Status.Unlisted) revert UnknownProtocol();
        if (p.status != Status.AtRisk) revert NotAtRisk();
        if (!guardians[msg.sender] && !publicDemo) revert NotGuardian();
        p.status = Status.Normal;
        emit ProtocolRestored(protocolId, block.timestamp);
    }

    // ---------------------------------------------------------------- views

    function protocolIds() external view returns (bytes32[] memory) {
        return _protocolIds;
    }

    function getProtocol(bytes32 protocolId) external view returns (Protocol memory) {
        return _protocols[protocolId];
    }

    function getSignal(uint256 seq) external view returns (Signal memory) {
        return _signals[seq];
    }

    /// @notice Whether `account` may raise a signal for `protocolId` right now, and when it can if not.
    function canRaise(address account, bytes32 protocolId) external view returns (bool allowed, uint256 availableAt) {
        Protocol storage p = _protocols[protocolId];
        if (p.status == Status.Unlisted) return (false, 0);
        if (guardians[account]) return (true, block.timestamp);
        if (!publicDemo) return (false, 0);
        availableAt = p.lastSignalAt == 0 ? block.timestamp : uint256(p.lastSignalAt) + demoCooldown;
        allowed = block.timestamp >= availableAt;
    }
}
