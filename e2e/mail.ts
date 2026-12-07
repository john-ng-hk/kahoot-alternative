type MailpitMessageSummary = {
  ID: string;
  To: Array<{ Address: string }>;
  Created: string;
};

type MailpitMessage = {
  Text?: string;
  HTML?: string;
};

const pollIntervalMs = 500;
const timeoutMs = 30_000;

export async function latestCode(
  mailApi: string,
  address: string,
  afterMs: number,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  const baseUrl = mailApi.replace(/\/$/, '');

  while (Date.now() < deadline) {
    const response = await fetch(`${baseUrl}/api/v1/messages`);
    if (!response.ok) {
      throw new Error(`Mailpit returned ${response.status} while listing messages.`);
    }

    const { messages } = (await response.json()) as {
      messages?: MailpitMessageSummary[];
    };
    const matchingMessages = (messages ?? [])
      .filter(
        (message) =>
          message.To?.some(
            (recipient) => recipient.Address.toLowerCase() === address.toLowerCase(),
          ) &&
          Number.isFinite(Date.parse(message.Created)) &&
          Date.parse(message.Created) > afterMs,
      )
      .sort((first, second) => Date.parse(second.Created) - Date.parse(first.Created));

    for (const message of matchingMessages) {
      const detailResponse = await fetch(`${baseUrl}/api/v1/message/${message.ID}`);
      if (!detailResponse.ok) {
        throw new Error(`Mailpit returned ${detailResponse.status} while reading a message.`);
      }

      const detail = (await detailResponse.json()) as MailpitMessage;
      const code = detail.Text?.match(/\b\d{6,10}\b/)?.[0];
      if (code) return code;
    }

    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  throw new Error(
    `Timed out after ${timeoutMs / 1000} seconds waiting for a sign-in code sent to ${address}.`,
  );
}
