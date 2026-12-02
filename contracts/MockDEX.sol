// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

/// @title MockDEX — deterministic testnet market for the Sentinel agent.
/// @notice Emulates a DEX pair (HSK / mUSD) on HashKey Chain Testnet, where no liquid
///         public HSKSwap pair exists yet. The price follows a smooth triangular wave
///         derived from block.number (±15% around the base price, 120-block period),
///         so the agent faces realistic momentum / mean-reversion structure and its
///         full decision loop — signal, guard, execute, exit — is exercised on-chain.
///         Swaps are real: HSK and mUSD actually change hands at the quoted price.
contract MockDEX {
    IERC20 public immutable token;
    uint256 public immutable basePrice; // mUSD per 1 HSK, 1e18-scaled
    uint256 public constant PERIOD = 120; // blocks per full wave

    event SwapBuy(address indexed trader, uint256 hskIn, uint256 tokenOut, uint256 price);
    event SwapSell(address indexed trader, uint256 tokenIn, uint256 hskOut, uint256 price);

    constructor(address _token, uint256 _basePrice) {
        token = IERC20(_token);
        basePrice = _basePrice;
    }

    receive() external payable {}

    /// @notice Current price: mUSD per 1 HSK, 1e18-scaled.
    function price() public view returns (uint256) {
        uint256 phase = block.number % PERIOD;
        uint256 half = PERIOD / 2;
        uint256 tri = phase <= half ? phase : PERIOD - phase; // 0..half
        uint256 factorBps = 8500 + (tri * 3000) / half;       // 8500..11500 bps
        return (basePrice * factorBps) / 10000;
    }

    /// @notice Buy mUSD with native HSK at the current price.
    function buyTokens() external payable returns (uint256 out) {
        require(msg.value > 0, "no value");
        uint256 p = price();
        out = (msg.value * p) / 1e18;
        require(token.balanceOf(address(this)) >= out, "dex inventory");
        require(token.transfer(msg.sender, out), "transfer failed");
        emit SwapBuy(msg.sender, msg.value, out, p);
    }

    /// @notice Sell mUSD back for native HSK at the current price.
    /// @dev Caller must approve this contract to spend amountIn of the token first.
    function sellTokens(uint256 amountIn) external returns (uint256 out) {
        require(amountIn > 0, "no amount");
        uint256 p = price();
        out = (amountIn * 1e18) / p;
        require(address(this).balance >= out, "dex float");
        require(token.transferFrom(msg.sender, address(this), amountIn), "transferFrom failed");
        (bool ok, ) = msg.sender.call{value: out}("");
        require(ok, "hsk send failed");
        emit SwapSell(msg.sender, amountIn, out, p);
    }
}
