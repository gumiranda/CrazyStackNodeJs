/** A stored event, as the lists of transactions answer it. Woovi may omit any field. */
export const webHookBody = {
  type: "object",
  properties: {
    _id: { type: "string", nullable: true },
    name: { type: "string", nullable: true },
    active: { type: "boolean", nullable: true },
    createdById: { type: "string", nullable: true },
    createdAt: { type: "string", nullable: true },
    event: { type: "string" },
    charge: {
      type: "object",
      properties: {
        customer: {
          type: "object",
          properties: {
            name: { type: "string" },
            email: { type: "string" },
            phone: { type: "string" },
            correlationID: { type: "string" },
            taxID: {
              type: "object",
              properties: {
                taxID: { type: "string" },
                type: { type: "string" },
              },
            },
          },
        },
        value: { type: "number" },
        comment: { type: "string" },
        identifier: { type: "string" },
        correlationID: { type: "string" },
        paymentLinkID: { type: "string" },
        transactionID: { type: "string" },
        status: { type: "string" },
        additionalInfo: {},
        discount: { type: "number" },
        valueWithDiscount: { type: "number" },
        expiresDate: { type: "string", format: "date-time" },
        type: { type: "string" },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
        paidAt: { type: "string", format: "date-time" },
        payer: {
          type: "object",
          properties: {},
        },
        brCode: { type: "string" },
        expiresIn: { type: "number" },
        pixKey: { type: "string" },
        paymentLinkUrl: { type: "string" },
        qrCodeImage: { type: "string" },
        globalID: { type: "string" },
      },
    },
    pix: {
      type: "object",
      properties: {},
    },
    company: {
      type: "object",
      properties: {},
    },
    account: {
      type: "object",
      properties: {},
    },
  },
};
/** What the webhook needs. The rest of the event is stored as Woovi sends it. */
const receivedEvent = {
  type: "object",
  required: ["event"],
  properties: {
    event: { type: "string" },
    charge: {
      type: "object",
      properties: {
        correlationID: { type: "string" },
        status: { type: "string" },
        value: { type: "number" },
        customer: {
          type: "object",
          nullable: true,
          properties: { correlationID: { type: "string" } },
        },
      },
    },
  },
};
export const wooviWebhook = {
  schema: {
    body: receivedEvent,
    response: {
      200: { type: "object", properties: { processed: { type: "boolean" } } },
    },
  },
};
