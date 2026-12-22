import axios, { AxiosInstance } from "axios";
import { PaymentGateway } from "../contracts";
import { env } from "../config";
import { GATEWAY_TIMEOUT, gatewayFailure } from "./gatewayFailure";

export class PagarmePaymentGateway extends PaymentGateway {
  getChargeByCustomer(data: any): Promise<any> {
    return data;
  }
  private readonly api: AxiosInstance;
  constructor(paymentKey: string) {
    super();
    // A chave ja vem convertida em base64 no env, sem o = no final
    this.api = axios.create({
      baseURL: "https://api.pagar.me/core/v5",
      timeout: GATEWAY_TIMEOUT,
      headers: { Authorization: `Basic ${paymentKey}=` },
    });
  }
  async deleteCharge(id: string): Promise<any> {
    try {
      const response = await this.api.delete(`/charges/${encodeURIComponent(id)}`);
      return response?.data;
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async getCharge(id: string): Promise<any> {
    try {
      const response = await this.api.get(`/orders/${encodeURIComponent(id)}`);
      return { charge: response?.data };
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async createCharge(data: any): Promise<any> {
    const { pagarmeOrder } = data;
    try {
      const { data } = await this.api.post("/orders", pagarmeOrder);
      return { charge: data };
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async createSubscription(body: any): Promise<any> {
    try {
      const { data } = await this.api.post("/subscriptions", body?.pagarmeSubscription);
      return { subscription: data };
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async getSubscription(id: string): Promise<any> {
    try {
      const response = await this.api.get(`/subscriptions/${encodeURIComponent(id)}`);
      return { subscription: response?.data };
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async createCustomer(body: any): Promise<any> {
    try {
      const { data } = await this.api.post("/customers", body?.pagarmeCustomer);
      return { customer: data };
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
  async getCustomer(id: string): Promise<any> {
    try {
      const response = await this.api.get(`/customers/${encodeURIComponent(id)}`);
      return { customer: response?.data };
    } catch (e: any) {
      return gatewayFailure(e);
    }
  }
}
export const makePagarmeAdapter = () => {
  return new PagarmePaymentGateway(env.pagarmeKeySecret);
};
