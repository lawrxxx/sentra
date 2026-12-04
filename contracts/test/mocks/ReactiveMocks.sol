// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";
import { IPayer } from "@reactive/src/interfaces/IPayer.sol";

/// @notice Test double for the Reactive Network system contract (Omni interface). Etched at 0x8888...8888.
contract MockSystemContract {
    struct Subscription {
        address subscriber;
        uint256 chainId;
        address contractAddress;
        uint256 topic0;
    }

    struct Request {
        address sender;
        uint256 chainId;
        address recipient;
        uint64 gasLimit;
        bytes payload;
    }

    Subscription[] public subscriptions;
    Request[] internal _requests;

    receive() external payable { }

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    function subscribe(uint256 chainId_, address contract_, uint256 topic0_, uint256, uint256, uint256) external {
        subscriptions.push(Subscription(msg.sender, chainId_, contract_, topic0_));
    }

    function unsubscribe(uint256, address, uint256, uint256, uint256, uint256) external { }

    function requestCallbackV_1_0(ISystemContract.CallbackConfiguration_V_1_0 memory c) external {
        _requests.push(Request(msg.sender, c.chainId, c.recipient, c.gasLimit, c.payload));
    }

    function requestCount() external view returns (uint256) {
        return _requests.length;
    }

    function getRequest(uint256 i) external view returns (Request memory) {
        return _requests[i];
    }

    function subscriptionCount() external view returns (uint256) {
        return subscriptions.length;
    }
}

/// @notice Test double for a destination-chain callback proxy. Injects the requesting reactive contract's
///         address into the first payload argument, as Reactive Network does, then calls the recipient.
contract MockCallbackProxy {
    event CallbackFailure(address recipient, bytes reason);

    receive() external payable { }

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    function deliver(address reactiveSender, address recipient, uint64 gasLimit, bytes memory payload)
        external
        returns (bool ok, bytes memory ret)
    {
        assembly {
            // payload layout: [len][selector(4)][arg0(32)]...; overwrite arg0 with the sender
            mstore(add(payload, 36), reactiveSender)
        }
        (ok, ret) = recipient.call{ gas: gasLimit }(payload);
        if (!ok) emit CallbackFailure(recipient, ret);
    }

    function charge(address payer, uint256 amount) external {
        IPayer(payable(payer)).pay(amount);
    }
}
