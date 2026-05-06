import { createServerFn } from "@tanstack/react-start";

export const PLATFORM_FEE_TK = 9;

export const getAdminBkash = createServerFn({ method: "GET" }).handler(async () => {
  return {
    number: process.env.ADMIN_BKASH_NUMBER ?? "",
    platformFee: PLATFORM_FEE_TK,
  };
});
