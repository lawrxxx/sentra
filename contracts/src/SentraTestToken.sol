// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title SentraTestToken
/// @notice Valueless testnet token used to try Sentra on Base Sepolia. Anyone can claim a fixed amount
///         from the built-in faucet once per cooldown period.
contract SentraTestToken is ERC20 {
    uint8 private immutable _decimals;
    uint256 public immutable faucetAmount;
    uint256 public constant FAUCET_COOLDOWN = 1 hours;

    mapping(address => uint256) public lastClaimAt;

    error FaucetCooldown(uint256 availableAt);

    constructor(string memory name_, string memory symbol_, uint8 decimals_, uint256 faucetAmount_)
        ERC20(name_, symbol_)
    {
        _decimals = decimals_;
        faucetAmount = faucetAmount_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    /// @notice Claim test tokens to your own address.
    function claim() external {
        uint256 last = lastClaimAt[msg.sender];
        if (last != 0 && block.timestamp < last + FAUCET_COOLDOWN) revert FaucetCooldown(last + FAUCET_COOLDOWN);
        lastClaimAt[msg.sender] = block.timestamp;
        _mint(msg.sender, faucetAmount);
    }

    function nextClaimAt(address account) external view returns (uint256) {
        uint256 last = lastClaimAt[account];
        return last == 0 ? 0 : last + FAUCET_COOLDOWN;
    }
}
