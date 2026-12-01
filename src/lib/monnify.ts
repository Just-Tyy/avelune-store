
import "server-only";

import { Buffer } from "node:buffer";

const MONNIFY_BASE_URL =
  process.env.MONNIFY_ENVIRONMENT === "live"
    ? "https://api.monnify.com"
    : "https://sandbox.monnify.com";

type MonnifyResponse<T> = {
  requestSuccessful: boolean;
  responseMessage: string;
  responseCode: string;
  responseBody: T;
};

export type MonnifyInitializeResponse = {
  transactionReference: string;
  paymentReference: string;
  checkoutUrl: string;
  status: string;
};

export type MonnifyVerificationResponse = {
  transactionReference: string;
  paymentReference: string;
  paymentStatus: string;
  amountPaid: string | number;
  totalPayable: string | number;
  currencyCode: string;
  paymentMethod: string;
  paidOn: string | null;
  customerDTO?: {
    email?: string;
    name?: string;
    mobileNumber?: string;
  };
};

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

function getCredentials() {
  const apiKey = process.env.MONNIFY_API_KEY;
  const apiSecret = process.env.MONNIFY_API_SECRET;
  const contractCode = process.env.MONNIFY_CONTRACT_CODE;

  if (!apiKey || !apiSecret || !contractCode) {
    throw new Error(
      "Monnify API Key, API Secret or Contract Code is missing."
    );
  }

  return { apiKey, apiSecret, contractCode };
}

async function monnifyRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(
    `${MONNIFY_BASE_URL}${endpoint}`,
    {
      ...options,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    }
  );

  const result = (await response.json()) as MonnifyResponse<T>;

  if (!response.ok || !result.requestSuccessful) {
    throw new Error(
      result.responseMessage || "Monnify request failed."
    );
  }

  return result.responseBody;
}

export async function getMonnifyAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const { apiKey, apiSecret } = getCredentials();

  const credentials = Buffer.from(
    `${apiKey}:${apiSecret}`
  ).toString("base64");

  const response = await monnifyRequest<{
    accessToken: string;
    expiresIn: number;
  }>("/api/v1/auth/login", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
    },
  });

  if (!response.accessToken) {
    throw new Error("Monnify did not return an access token.");
  }

  cachedToken = response.accessToken;

  // Refresh the token one minute before it expires.
  tokenExpiresAt =
    Date.now() + Math.max(response.expiresIn - 60, 60) * 1000;

  return cachedToken;
}

export async function initializeMonnifyTransaction(input: {
  amount: number;
  customerName: string;
  customerEmail: string;
  paymentReference: string;
  paymentDescription: string;
  redirectUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<MonnifyInitializeResponse> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Invalid Monnify transaction amount.");
  }

  const { contractCode } = getCredentials();
  const token = await getMonnifyAccessToken();

  return monnifyRequest<MonnifyInitializeResponse>(
    "/api/v1/merchant/transactions/init-transaction",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        amount: input.amount,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        paymentReference: input.paymentReference,
        paymentDescription: input.paymentDescription,
        currencyCode: "NGN",
        contractCode,
        redirectUrl: input.redirectUrl,
        paymentMethods: [
          "CARD",
          "ACCOUNT_TRANSFER",
          "USSD",
        ],
        metadata: input.metadata ?? {},
      }),
    }
  );
}

export async function verifyMonnifyTransaction(
  paymentReference: string
): Promise<MonnifyVerificationResponse> {
  if (!paymentReference.trim()) {
    throw new Error("Payment reference is required.");
  }

  const token = await getMonnifyAccessToken();

  return monnifyRequest<MonnifyVerificationResponse>(
    `/api/v2/merchant/transactions/query?paymentReference=${encodeURIComponent(
      paymentReference
    )}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
}
