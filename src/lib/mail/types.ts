export interface MailAddress {
  name?: string;
  address: string;
}

/** read from a file, or made in memory such as a qr code */
export type MailAttachment = { filename: string; cid: string } & ({ path: string; content?: never } | { content: Buffer; path?: never });

export interface MailMessage {
  to: MailAddress | MailAddress[] | string | string[];
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  allowTestRecipientRedirect?: boolean;
  attachments?: MailAttachment[];
}

export interface MailResult {
  id: string | null;
  accepted: string[];
  rejected: string[];
}
