import { web3, TOKEN_ABI, TOKEN_FORWARDER_ABI } from "../config/web3.config";

import { PrismaClient } from "@prisma/client";
import { decrypt } from "../controllers/contract.controller";
const prisma = new PrismaClient();

export const transferTokens = async (
  tokenAddress: string, // Адрес токена (USDT, USDC, DAI)
  ownerAddress: string, // Адрес владельца токенов (from в transferFrom)
  recipientAddress: string, // Адрес получателя токенов (to в transferFrom)
  amount: string, // Количество токенов (строка)
  tokenForwarderContractAddress: string, // Адрес контракта TokenForwarder (это contractAddress из вашей БД)
  userId: number, // ID пользователя (для привязки к записи контракта)
) => {
  // 1. Получаем зашифрованный приватный ключ и адрес владельца TokenForwarder из БД
  const contractRecord = await prisma.contract.findFirst({
    where: {
      contractAddress: tokenForwarderContractAddress.toLowerCase(),
      // Добавляем userId для более строгой проверки доступа,
      // гарантируя, что только пользователь, "владеющий" этой записью контракта, может ее использовать.
      userId: Number(userId),
    },
  });

  if (!contractRecord || !contractRecord.encryptedPrivateKey) {
    throw new Error(
      "Contract or private key not found for the given contract address and user.",
    );
  }

  // Адрес владельца TokenForwarder (тот, что в Solidity `owner`) теперь берем из poolAddress
  const tokenForwarderOwnerAddress = contractRecord.poolAddress;
  const tokenForwarderOwnerPrivateKey = decrypt(
    contractRecord.encryptedPrivateKey,
  );

  // 2. Инициализируем контракт TokenForwarder
  const tokenForwarderContract = new web3.eth.Contract(
    TOKEN_FORWARDER_ABI as any,
    tokenForwarderContractAddress,
  );

  // 3. Преобразуем количество токенов
  let decimals: number;
  if (
    tokenAddress.toLowerCase() ===
    "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9".toLowerCase()
  ) {
    // USDT
    decimals = 6;
  } else if (
    tokenAddress.toLowerCase() ===
    "0xaf88d065e77c8cC2239327C5EDb3A432268e5831".toLowerCase()
  ) {
    // USDC
    decimals = 6;
  } else if (
    tokenAddress.toLowerCase() ===
    "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1".toLowerCase()
  ) {
    // DAI
    decimals = 18;
  } else {
    // В идеале, запросить decimals из контракта токена или иметь более надежный маппинг.
    // Для этого примера просто выдаем ошибку.
    throw new Error(
      `Unsupported token address: ${tokenAddress}. Please specify decimals.`,
    );
  }
  const tokenAmount = web3.utils.toWei(amount, decimals);

  let gasEstimate;
  try {
    gasEstimate = await tokenForwarderContract.methods
      .forwardTokens(tokenAddress, ownerAddress, recipientAddress, tokenAmount)
      .estimateGas({ from: tokenForwarderOwnerAddress }); // Вызов должен быть от фактического владельца TokenForwarder
  } catch (error) {
    console.error("Ошибка при оценке газа для forwardTokens:", error);
    throw error;
  }

  let latestBlock;
  try {
    latestBlock = await web3.eth.getBlock("latest");
  } catch (error) {
    console.error("Ошибка при получении последнего блока:", error);
    throw error;
  }

  const baseFeePerGas = latestBlock.baseFeePerGas
    ? parseInt(latestBlock.baseFeePerGas.toString())
    : 0;
  const priorityFee = parseInt(web3.utils.toWei("0.1", "gwei"));
  const maxFeePerGas = baseFeePerGas + priorityFee;

  const tx = {
    from: tokenForwarderOwnerAddress, // Убедитесь, что это владелец TokenForwarder
    to: tokenForwarderContractAddress, // Адрес самого контракта TokenForwarder
    gas: gasEstimate,
    maxFeePerGas: maxFeePerGas.toString(),
    maxPriorityFeePerGas: priorityFee.toString(),
    data: tokenForwarderContract.methods
      .forwardTokens(tokenAddress, ownerAddress, recipientAddress, tokenAmount)
      .encodeABI(),
    chainId: 42161, // Убедитесь, что это правильный ID вашей сети
  };

  let signedTx;
  try {
    signedTx = await web3.eth.accounts.signTransaction(
      tx,
      tokenForwarderOwnerPrivateKey,
    );
  } catch (error) {
    console.error("Ошибка при подписании транзакции:", error);
    throw error;
  }

  let receipt;
  try {
    receipt = await web3.eth.sendSignedTransaction(signedTx.rawTransaction!);
    return receipt;
  } catch (error: any) {
    if (error.receipt) {
      console.error("Receipt of the error:", error.receipt);
    }
    console.error("Ошибка при отправке подписанной транзакции:", error);
    throw error;
  }
};
