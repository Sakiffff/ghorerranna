import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

const searchSchema = z.object({
  ref: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,16}$/)
    .optional()
    .catch(undefined),
});

export const Route = createFileRoute("/chef-signup")({
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    const qs = new URLSearchParams({ signup: "chef" });
    if (search.ref) qs.set("ref", search.ref);
    throw redirect({ href: `/?${qs.toString()}` });
  },
  component: () => null,
});
