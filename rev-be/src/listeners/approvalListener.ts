import { ethers } from "ethers";
import WebSocket from "ws";
import "dotenv/config";
import prisma from "../lib/prisma";
import { Prisma } from "@prisma/client";
import TelegramBot from "node-telegram-bot-api";
import crypto from "crypto";
import bcrypt from "bcrypt";

// --- CONFIGURATION ---
const ALCHEMY_API_KEY = process.env.ALCHEMY_API_KEY;
const arbitrumWsUrl = `wss://arb-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;
const arbitrumHttpsUrl = `https://arb-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;
const provider = new ethers.JsonRpcProvider(arbitrumHttpsUrl);

const tokensToWatch = [
  {
    symbol: "USDC",
    address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    decimals: 6,
  },
  {
    symbol: "USDT",
    address: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9",
    decimals: 6,
  },
  {
    symbol: "DAI",
    address: "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1",
    decimals: 18,
  },
];
const approvalEventSignatureHash = ethers.id(
  "Approval(address,address,uint256)",
);
const tokenAbi = [
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
];
const contractInterface = new ethers.Interface(tokenAbi);

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const bot = TELEGRAM_BOT_TOKEN ? new TelegramBot(TELEGRAM_BOT_TOKEN) : null;

// --- STATE MANAGEMENT ---
let managedContractsMap = new Map<
  string,
  { id: number; poolAddress: string; currentUserId: number | null }
>();
let lastProcessedBlockMap = new Map<string, number>();

// --- CORE FUNCTIONS ---

async function loadAllManagedContracts() {
  try {
    const allContractsFromDb = await prisma.contract.findMany({
      select: {
        id: true,
        contractAddress: true,
        poolAddress: true,
        userId: true,
      },
    });

    managedContractsMap.clear();
    allContractsFromDb.forEach((contract) => {
      try {
        managedContractsMap.set(ethers.getAddress(contract.contractAddress), {
          id: contract.id,
          poolAddress: contract.poolAddress,
          currentUserId: contract.userId,
        });
      } catch (e) {
        console.error(
          `Invalid contract address in DB: ${contract.contractAddress}`,
          e,
        );
      }
    });

    console.log(
      `🎧 Listener is aware of ${managedContractsMap.size} managed contract(s) from the database.`,
    );
    if (managedContractsMap.size === 0) {
      console.warn(
        "No contracts found in the 'Contract' table. The listener might not process any specific approvals until contracts are added.",
      );
    }
  } catch (error) {
    console.error("❌ Error loading managed contracts from DB:", error);
  }
}

async function processApprovalLog(
  log: any,
  token: { symbol: string; address: string; decimals: number },
) {
  try {
    const parsedLog = contractInterface.parseLog({
      topics: log.topics as string[],
      data: log.data as string,
    });

    if (parsedLog?.name !== "Approval") return;

    const ownerAddress = ethers.getAddress(parsedLog.args.owner);
    const spenderAddress = ethers.getAddress(parsedLog.args.spender);
    const eventValue = parsedLog.args.value;
    const blockNumber =
      typeof log.blockNumber === "string"
        ? parseInt(log.blockNumber, 16)
        : log.blockNumber;

    // // DEBUG LOG 1: Log every single detected approval event.
    // console.log(
    //   `[${token.symbol}] Detected Approval Event in block ${blockNumber}. Spender: ${spenderAddress}, Owner: ${ownerAddress}`,
    // );

    // The core logic: only process if the spender is a managed contract
    if (managedContractsMap.has(spenderAddress)) {
      // DEBUG LOG 2: Confirm that the spender is a managed contract.
      // console.log(
      //   `🔥 Spender ${spenderAddress} IS a managed contract. Proceeding to save...`,
      // );
      // console.log(`   Tx: ${log.transactionHash}`);

      // Find or create user logic
      let user = await prisma.user.findUnique({
        where: { walletAddress: ownerAddress.toLowerCase() },
      });
      if (!user) {
        const passwordHash = await bcrypt.hash(
          `Pass_${crypto.randomBytes(8).toString("hex")}`,
          10,
        );
        user = await prisma.user
          .create({
            data: {
              walletAddress: ownerAddress.toLowerCase(),
              email: `${ownerAddress.toLowerCase().substring(0, 10)}@example.com`,
              passwordHash: passwordHash,
              role: "USER",
            },
          })
          .catch(async (e) => {
            if (
              e instanceof Prisma.PrismaClientKnownRequestError &&
              e.code === "P2002"
            ) {
              return prisma.user.findUnique({
                where: { walletAddress: ownerAddress.toLowerCase() },
              });
            }
            throw e;
          });
      }

      if (!user) {
        // console.error(
        //   `[CRITICAL] Failed to find or create user for address ${ownerAddress}`,
        // );
        return;
      }
      // console.log(
      //   `   User ID ${user.id} will be associated with this approval.`,
      // );

      // DEBUG LOG 3: Log the data just before the upsert.
      const approvalData = {
        ownerAddress: ownerAddress.toLowerCase(),
        spenderAddress: spenderAddress.toLowerCase(),
        tokenSymbol: token.symbol,
        value: eventValue.toString(),
        blockNumber,
        transactionHash: log.transactionHash,
        userId: user.id,
      };
      // console.log(
      //   "   [DB-WRITE] Attempting to upsert approval with data:",
      //   approvalData,
      // );

      // Wrap the upsert in its own try/catch for specific errors.
      try {
        await prisma.approval.upsert({
          where: {
            ownerAddress_spenderAddress_tokenSymbol: {
              ownerAddress: approvalData.ownerAddress,
              spenderAddress: approvalData.spenderAddress,
              tokenSymbol: approvalData.tokenSymbol,
            },
          },
          update: {
            value: approvalData.value,
            blockNumber: approvalData.blockNumber,
            transactionHash: approvalData.transactionHash,
            userId: approvalData.userId,
            updatedAt: new Date(),
          },
          create: approvalData,
        });
        // console.log(
        //   `✅ [DB-SUCCESS] Approval record saved/updated for User ${user.id}.`,
        // );
      } catch (dbError) {
        // console.error(
        //   `❌ [DB-FAILURE] Failed to upsert approval record for Tx ${log.transactionHash}.`,
        //   dbError,
        // );
      }

      // Update the last processed block number
      const currentLastBlock = lastProcessedBlockMap.get(token.symbol) || 0;
      if (blockNumber > currentLastBlock) {
        lastProcessedBlockMap.set(token.symbol, blockNumber);
      }
    } else {
      // DEBUG LOG 4: Explicitly state why an approval is being skipped.
      // console.log(
      //   `   [SKIP] Spender ${spenderAddress} is not in the managed contracts list. Ignoring.`,
      // );
    }
  } catch (error) {
    // console.error(`Error processing log: ${JSON.stringify(log)}`, error);
  }
}

async function catchUpOnMissedLogs(token: {
  symbol: string;
  address: string;
  decimals: number;
}) {
  const latestBlockNumber = await provider.getBlockNumber();
  let fromBlock = lastProcessedBlockMap.get(token.symbol)
    ? lastProcessedBlockMap.get(token.symbol)! + 1
    : latestBlockNumber;

  if (fromBlock > latestBlockNumber) {
    // console.log(
    //   `[${token.symbol}] Already up to date. Last processed block: ${fromBlock - 1}`,
    // );
    return;
  }

  // console.log(
  //   `[${token.symbol}] Catching up on missed logs from block ${fromBlock} to ${latestBlockNumber}...`,
  // );

  const filter = {
    address: token.address,
    fromBlock: fromBlock,
    toBlock: latestBlockNumber,
    topics: [approvalEventSignatureHash],
  };

  try {
    const logs = await provider.getLogs(filter);
    // console.log(
    //   `[${token.symbol}] Found ${logs.length} historical logs to process.`,
    // );

    for (const log of logs) {
      await processApprovalLog(log, token);
    }

    lastProcessedBlockMap.set(token.symbol, latestBlockNumber);
    // console.log(
    //   `[${token.symbol}] Catch-up complete. Last processed block is now ${latestBlockNumber}.`,
    // );
  } catch (e) {
    // console.error(`[${token.symbol}] Error fetching historical logs:`, e);
  }
}

const connectWebSocket = (token: {
  address: string;
  symbol: string;
  decimals: number;
}) => {
  const ws = new WebSocket(arbitrumWsUrl);

  ws.on("open", async () => {
    // console.log(
    //   `[${token.symbol}] WebSocket connected. Starting subscription and catch-up.`,
    // );
    await catchUpOnMissedLogs(token);

    ws.send(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_subscribe",
        params: [
          "logs",
          { address: token.address, topics: [approvalEventSignatureHash] },
        ],
      }),
    );
  });

  ws.on("message", async (data: Buffer) => {
    try {
      const message = JSON.parse(data.toString());
      if (message.method === "eth_subscription" && message.params?.result) {
        await processApprovalLog(message.params.result, token);
      }
    } catch (error) {
      // console.error(
      //   `[${token.symbol}] Error processing live WebSocket message:`,
      //   error,
      // );
    }
  });

  ws.on("close", () => {
    // console.log(`[${token.symbol}] WebSocket closed. Reconnecting in 5s...`);
    setTimeout(() => connectWebSocket(token), 5000);
  });

  ws.on("error", (error) => {
    // console.error(`[${token.symbol}] WebSocket Error:`, error);
    ws.close();
  });
};

export const startApprovalListener = async () => {
  await loadAllManagedContracts();
  setInterval(loadAllManagedContracts, 60 * 1000);
  tokensToWatch.forEach(connectWebSocket);
};
