import { Types } from 'mongoose';
import type { ListingDocument } from '../../../src/models/listing.schema';
import { toPublicListing } from '../../../src/services/mappers/to-public-listing';

describe('toPublicListing', () => {
  it('constrói a resposta sem expor o identificador do autor ou as chaves das imagens', () => {
    const id = new Types.ObjectId();
    const listing = {
      _id: id,
      ownerId: new Types.ObjectId(),
      kind: 'offer',
      type: 'sale',
      title: 'Calculadora',
      description: 'Em bom estado',
      category: 'electronics',
      condition: 'good',
      priceCents: 1000,
      images: [{
        storageKey: 'chave-privada',
        url: 'https://test.ufs.sh/f/chave-privada',
        originalName: 'imagem.png',
        mimeType: 'image/png',
        size: 10,
      }],
      status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
    } as unknown as ListingDocument;

    const response = toPublicListing(listing, 'aluno');

    expect(response.owner).toEqual({ username: 'aluno' });
    expect(response.images).toEqual([
      `/marketplace/listings/${id.toString()}/images/0`,
    ]);
    expect(response).not.toHaveProperty('ownerId');
    expect(JSON.stringify(response)).not.toContain('chave-privada');
  });
});
