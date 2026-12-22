import axios, { AxiosInstance } from "axios";
import { PaymentGateway } from "../contracts";
import { env } from "../config";
import { GATEWAY_TIMEOUT, gatewayFailure } from "./gatewayFailure";

export class WooviPaymentGateway extends PaymentGateway {
  private readonly api: AxiosInstance;
  constructor(paymentKey: string) {
    super();
    this.api = axios.create({
      baseURL: "https://api.openpix.com.br/api/v1",
      timeout: GATEWAY_TIMEOUT,
      headers: { Authorization: paymentKey },
    });
  }
  async deleteCharge(id: string): Promise<any> {
    try {
      const response = await this.api.delete(`/charge/${encodeURIComponent(id)}`);
      return response?.data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async getCharge(id: string): Promise<any> {
    try {
      const response = await this.api.get(`/charge/${encodeURIComponent(id)}`);
      return response?.data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async createCharge(data: any): Promise<any> {
    const { correlationID, value, comment } = data;
    try {
      const { data } = await this.api.post("/charge?return_existing=true", {
        correlationID,
        value,
        comment,
      });
      return data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async createSubscription(body: any): Promise<any> {
    try {
      const { data } = await this.api.post("/subscriptions", body);
      return data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async getSubscription(id: string): Promise<any> {
    try {
      const response = await this.api.get(`/subscriptions/${encodeURIComponent(id)}`);
      return response?.data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async createCustomer(body: any): Promise<any> {
    try {
      const { data } = await this.api.post("/customer", body);
      return data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async getCustomer(id: string): Promise<any> {
    try {
      const response = await this.api.get(`/customer/${encodeURIComponent(id)}`);
      return response?.data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async getChargeByCustomer(correlationID: string): Promise<any> {
    try {
      const response = await this.api.get(
        `/charge?customer=${encodeURIComponent(correlationID)}&status=ACTIVE`
      );
      return response?.data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
}
export const makeWooviAdapter = () => {
  return new WooviPaymentGateway(env.wooviKey);
};
