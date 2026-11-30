import { randomUUID } from 'node:crypto';
import { createConnection, type Connection, type Model, Types } from 'mongoose';
import { Listing, ListingSchema } from '../../../src/models/listing.schema';
import {
  MarketplaceConversation,
  MarketplaceConversationSchema,
} from '../../../src/models/marketplace-conversation.schema';
import {
  MarketplaceMessage,
  MarketplaceMessageSchema,
} from '../../../src/models/marketplace-message.schema';
import { ListingsRepository } from '../../../src/repositories/listings.repository';
import { MarketplaceConversationsRepository } from '../../../src/repositories/marketplace-conversations.repository';

describe('MarketplaceRepository com MongoDB real', () => {
  let connection: Connection;
  let listings: Model<Listing>;
  let conversations: Model<MarketplaceConversation>;
  let messages: Model<MarketplaceMessage>;
  let repository: MarketplaceConversationsRepository;
  let listingsRepository: ListingsRepository;
  const ownerId = new Types.ObjectId();
  const interestedId = new Types.ObjectId();

  beforeAll(async () => {
    const uri = process.env.MONGODB_TEST_URI;
    if (
      !uri ||
      !/^mongodb(?:\+srv)?:\/\/[^/]+\/[a-zA-Z0-9_-]+_test(?:\?|$)/.test(uri)
    )
      throw new Error(
        'MONGODB_TEST_URI deve indicar uma base de teste terminada em _test.',
      );
    connection = createConnection(uri, {
      dbName: `marketplace_test_${randomUUID().replace(/-/g, '')}`,
      serverSelectionTimeoutMS: 5000,
    });
    await connection.asPromise();
    if (
      !connection.db ||
      !(await connection.db.admin().command({ hello: 1 })).setName
    )
      throw new Error('Os testes exigem um replica set MongoDB.');
    listings = connection.model(Listing.name, ListingSchema);
    conversations = connection.model(
      MarketplaceConversation.name,
      MarketplaceConversationSchema,
    );
    messages = connection.model(
      MarketplaceMessage.name,
      MarketplaceMessageSchema,
    );
    await Promise.all([listings.init(), conversations.init(), messages.init()]);
    listingsRepository = new ListingsRepository(listings);
    repository = new MarketplaceConversationsRepository(
      listingsRepository,
      conversations,
      messages,
      connection,
    );
  }, 20000);

  afterAll(async () => {
    if (connection?.db && connection.name.startsWith('marketplace_test_')) {
      await connection.dropDatabase();
      await connection.close();
    }
  });

  it('reutiliza a conversa e impede novos contactos depois do fecho', async () => {
    const listing = await listings.create({
      ownerId,
      kind: 'request',
      type: 'sale',
      category: 'electronics',
      title: 'Procuro calculadora',
      description: 'Para estudar',
    });
    const id = listing._id.toString();
    const first = await repository.openConversation(
      id,
      interestedId.toString(),
    );
    const second = await repository.openConversation(
      id,
      interestedId.toString(),
    );
    expect(first.conversation?._id.toString()).toBe(
      second.conversation?._id.toString(),
    );
    expect(await conversations.countDocuments({ listingId: listing._id })).toBe(
      1,
    );
    expect(
      (await repository.openConversation(id, ownerId.toString())).reason,
    ).toBe('owner');
    await listingsRepository.updateActiveListing(id, { status: 'completed' });
    expect(
      (await repository.openConversation(id, new Types.ObjectId().toString()))
        .reason,
    ).toBe('missing');
    if (!first.conversation) throw new Error('A conversa não foi criada.');
    const conversationId = first.conversation._id.toString();
    const saved = await repository.createConversationMessage(
      conversationId,
      interestedId.toString(),
      'Olá',
    );
    expect(saved?.text).toBe('Olá');
    expect(
      await repository.createConversationMessage(
        conversationId,
        new Types.ObjectId().toString(),
        'Olá',
      ),
    ).toBeNull();
    expect(
      (await repository.listConversationMessages(conversationId, 1, 10)).total,
    ).toBe(1);
  });

  it('a base de dados impede conversas duplicadas', async () => {
    const listingId = new Types.ObjectId();
    await conversations.create({
      listingId,
      ownerId,
      participantId: interestedId,
    });
    await expect(
      conversations.create({ listingId, ownerId, participantId: interestedId }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('reutiliza a mesma conversa em contactos simultâneos', async () => {
    const listing = await listings.create({
      ownerId,
      kind: 'request',
      type: 'sale',
      category: 'electronics',
      title: 'Procuro calculadora',
      description: 'Para estudar',
    });
    const id = listing._id.toString();
    const [first, second] = await Promise.all([
      repository.openConversation(id, interestedId.toString()),
      repository.openConversation(id, interestedId.toString()),
    ]);
    expect(first.conversation).toBeDefined();
    expect(first.conversation?._id.toString()).toBe(
      second.conversation?._id.toString(),
    );
    expect(await conversations.countDocuments({ listingId: listing._id })).toBe(
      1,
    );
  });
});
