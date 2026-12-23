import { adaptRoute } from "@/application/adapters";
import {
  makeLoadAccountController,
  makeLogoutController,
  makeWhoAmIController,
} from "@/slices/account/controllers";

export const refreshAdapter = () => adaptRoute(makeLoadAccountController());
export const logoutAdapter = () => adaptRoute(makeLogoutController());
export const whoAmIAdapter = () => adaptRoute(makeWhoAmIController());
