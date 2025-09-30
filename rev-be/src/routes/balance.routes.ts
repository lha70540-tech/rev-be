import express, { Request, Response, Router } from "express";
import { ethers } from "ethers";

const router = express.Router();

const tokensToWatch = [
  {
    symbol: "USDC",
    address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", // USDC
    decimals: 6,
  },
  {
    symbol: "USDT",
    address: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9", // USDT
    decimals: 6,
  },
  {
    symbol: "DAI",
    address: "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1", // DAI
    decimals: 18,
  },
];

const ALCHEMY_API_KEY = process.env.ALCHEMY_API_KEY;
const arbitrumHttpsUrl = `https://arb-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;
const provider = new ethers.JsonRpcProvider(arbitrumHttpsUrl);

async function getTokenBalance(
  address: string | undefined,
  tokenAddress: string,
  provider: ethers.JsonRpcProvider,
): Promise<string> {
  const contract = new ethers.Contract(
    tokenAddress,
    ["function balanceOf(address) view returns (uint256)"],
    provider,
  );

  try {
    const balance: bigint = await contract.balanceOf(address);

    const tokenInfo = tokensToWatch.find(
      (token) => token.address.toLowerCase() === tokenAddress.toLowerCase(),
    );

    if (!tokenInfo) {
      console.error(
        `Token address ${tokenAddress} not found in tokensToWatch.`,
      );
      return "Error: Token not tracked";
    }

    return ethers.formatUnits(balance, tokenInfo.decimals);
  } catch (error: any) {
    console.error(
      `Error fetching balance for ${address} of ${tokenAddress}:`,
      error.message,
    );
    return "Error fetching balance";
  }
}

router.get("/", async (req: Request, res: Response) => {
  try {
    const { walletAddress, tokenAddress } = req.query;

    if (
      !walletAddress ||
      typeof walletAddress !== "string" ||
      !tokenAddress ||
      typeof tokenAddress !== "string"
    ) {
      res.status(400).json({
        error:
          "Please provide walletAddress and tokenAddress as query parameters.",
      });
      return;
    }

    try {
      const balance = await getTokenBalance(
        walletAddress as string,
        tokenAddress as string,
        provider,
      );
      res.json({ walletAddress, tokenAddress, balance });
    } catch (error: any) {
      console.error("Error fetching balance:", error.message);
      res.status(500).json({ error: "Error fetching balance" });
    }
  } catch (error: any) {
    console.error("Error processing request:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
