// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AgentVault — testnet vault for the Sentinel AI trading agent (HSK Chain Horizon, Track 1)
/// @notice Holds tHSK on HashKey Chain Testnet (chainId 133). Only the designated agent
///         may execute trades, and every trade passes hard risk guards enforced on-chain:
///         per-trade cap, minimum cooldown, and a vault-level stop-loss that freezes trading.
contract AgentVault {
    address public owner;
    address public agent;
    uint256 public maxTradeWei;      // per-trade cap
    uint256 public cooldownSec;      // min seconds between trades
    uint256 public stopLossBps;      // freeze trading if vault value drops this much from peak (bps)
    uint256 public peakBalance;
    uint256 public lastTradeAt;
    bool public frozen;

    event Deposited(address indexed from, uint256 amount);
    event TradeExecuted(address indexed agent, address indexed target, uint256 amount, bytes data);
    event Frozen(string reason);
    event AgentUpdated(address indexed newAgent);
    event GuardsUpdated(uint256 maxTradeWei, uint256 cooldownSec, uint256 stopLossBps);

    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }
    modifier onlyAgent() { require(msg.sender == agent, "not agent"); _; }

    constructor(address _agent, uint256 _maxTradeWei, uint256 _cooldownSec, uint256 _stopLossBps) {
        owner = msg.sender;
        agent = _agent;
        maxTradeWei = _maxTradeWei;
        cooldownSec = _cooldownSec;
        stopLossBps = _stopLossBps;
    }

    receive() external payable { _deposit(); }
    function deposit() external payable { _deposit(); }

    function _deposit() internal {
        if (address(this).balance > peakBalance) peakBalance = address(this).balance;
        emit Deposited(msg.sender, msg.value);
    }

    /// @notice Agent executes a call (e.g. a DEX swap), optionally spending up to
    ///         maxTradeWei of vault funds (value). All risk guards run on-chain
    ///         before the call is forwarded.
    function executeTrade(address target, bytes calldata data, uint256 value) external onlyAgent returns (bytes memory) {
        require(!frozen, "vault frozen");
        require(value <= maxTradeWei, "trade cap exceeded");
        require(block.timestamp >= lastTradeAt + cooldownSec, "cooldown");
        // Stop-loss check against peak balance
        uint256 bal = address(this).balance;
        if (peakBalance > 0 && bal * 10000 < peakBalance * (10000 - stopLossBps)) {
            frozen = true;
            emit Frozen("stop-loss");
            revert("stop-loss triggered");
        }
        lastTradeAt = block.timestamp;
        (bool ok, bytes memory ret) = target.call{value: value}(data);
        require(ok, "trade failed");
        emit TradeExecuted(msg.sender, target, value, data);
        return ret;
    }

    function setAgent(address _agent) external onlyOwner { agent = _agent; emit AgentUpdated(_agent); }
    function setGuards(uint256 _maxTradeWei, uint256 _cooldownSec, uint256 _stopLossBps) external onlyOwner {
        maxTradeWei = _maxTradeWei; cooldownSec = _cooldownSec; stopLossBps = _stopLossBps;
        emit GuardsUpdated(_maxTradeWei, _cooldownSec, _stopLossBps);
    }
    function unfreeze() external onlyOwner { frozen = false; peakBalance = address(this).balance; }
    function withdraw(uint256 amount) external onlyOwner {
        require(amount <= address(this).balance, "insufficient");
        (bool ok, ) = owner.call{value: amount}("");
        require(ok, "withdraw failed");
    }
}
