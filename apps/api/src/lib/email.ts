export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailService {
  send(message: EmailMessage): Promise<void>;
}

/** Development: prints emails to the API console so you can click the links. */
export class ConsoleEmailService implements EmailService {
  async send(message: EmailMessage): Promise<void> {
    console.log(
      `\n──── Email (not sent: no RESEND_API_KEY) ────\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n────────────────────────────────────────────\n`,
    );
  }
}

/** Tests: keeps emails in memory so tests can read the links. */
export class MemoryEmailService implements EmailService {
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
  last(): EmailMessage | undefined {
    return this.sent.at(-1);
  }
}

/** Production: sends through Resend's HTTP API. */
export class ResendEmailService implements EmailService {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.from, to: message.to, subject: message.subject, text: message.text }),
    });
    if (!res.ok) {
      throw new Error(`Email send failed with status ${res.status}`);
    }
  }
}
