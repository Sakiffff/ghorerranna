import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

const searchSchema = z.object({
  ref: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,16}$/).optional().catch(undefined),
});

export const Route = createFileRoute("/chef-signup")({
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({
      to: "/",
      search: { signup: "chef", ...(search.ref ? { ref: search.ref } : {}) } as never,
    });
  },
  component: () => null,
});
