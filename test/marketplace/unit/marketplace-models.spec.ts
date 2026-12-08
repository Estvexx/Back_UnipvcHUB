import { model, Types } from 'mongoose';
import { MarketplaceConversationSchema } from '../../../src/models/marketplace-conversation.schema';
import { MarketplaceMessageSchema } from '../../../src/models/marketplace-message.schema';
import { ListingSchema } from '../../../src/models/listing.schema';

describe('Modelos do chat do marketplace', () => {
  const Conversation = model(
    'MarketplaceConversationTest',
    MarketplaceConversationSchema,
  );
  const Message = model('MarketplaceMessageTest', MarketplaceMessageSchema);
  const Listing = model('MarketplaceListingTest', ListingSchema);

  it('define um índice único para cada interessado numa publicação', () => {
    expect(Conversation.schema.indexes()).toEqual(
      expect.arrayContaining([
        expect.arrayContaining([
          { listingId: 1, participantId: 1 },
          expect.objectContaining({ unique: true }),
        ]),
      ]),
    );
  });

  it('rejeita mensagens vazias e mensagens com mais de 500 caracteres', () => {
    const base = {
      conversationId: new Types.ObjectId(),
      senderId: new Types.ObjectId(),
    };
    expect(new Message({ ...base, text: '   ' }).validateSync()).toBeDefined();
    expect(
      new Message({ ...base, text: 'a'.repeat(501) }).validateSync(),
    ).toBeDefined();
    expect(
      new Message({ ...base, text: 'a'.repeat(500) }).validateSync(),
    ).toBeUndefined();
  });

  it('valida as regras de preço e fotografias das ofertas e pedidos', async () => {
    const base = {
      ownerId: new Types.ObjectId(),
      title: 'Calculadora',
      description: 'Calculadora científica',
      category: 'electronics',
      type: 'sale',
    };
    await expect(
      new Listing({
        ...base,
        kind: 'offer',
        condition: 'good',
        images: [{
          storageKey: 'chave',
          url: 'https://test.ufs.sh/f/chave',
          originalName: 'imagem.png',
          mimeType: 'image/png',
          size: 10,
        }],
        priceCents: 1000,
      }).validate(),
    ).resolves.toBeUndefined();
    await expect(
      new Listing({
        ...base,
        kind: 'offer',
        condition: 'good',
        images: [],
      }).validate(),
    ).rejects.toThrow();
    await expect(
      new Listing({ ...base, kind: 'request', priceCents: 100 }).validate(),
    ).rejects.toThrow();
    await expect(
      new Listing({ ...base, kind: 'request' }).validate(),
    ).resolves.toBeUndefined();
  });
});
