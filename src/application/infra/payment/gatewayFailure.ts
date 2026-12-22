import { PaymentUnavailableError } from "@/application/errors";

/** Time limit of a call to a gateway, in milliseconds. */
export const GATEWAY_TIMEOUT = 10000;

/** Our credentials or our traffic were refused: nothing that the client can correct. */
const OUR_FAULT = [401, 403, 429];

/**
 * What the gateway refused comes back as its answer (`{ error }`). When there is no answer
 * (network, timeout, 5xx) nobody knows if the operation happened: throws, and who retries
 * must send the same identifier.
 */
export const gatewayFailure = (error: any): any => {
  // axios keeps the answer in `response`, Stripe puts the status in the error itself
  const status = error?.response?.status ?? error?.statusCode;
  if (!status || status >= 500 || OUR_FAULT.includes(status)) {
    throw new PaymentUnavailableError(error);
  }
  return error?.response?.data || { error: "Payment refused by the gateway" };
};
