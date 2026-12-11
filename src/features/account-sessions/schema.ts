import { z } from "zod";

export const sessionIdSchema = z.object({ sessionId: z.uuid("Choose a device from the list.") });
