export type UploadedFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

// A chave identifica o ficheiro; o URL é apenas o endereço público estável do CDN.
export type StoredFile = {
  storageKey: string;
  url: string;
  originalName: string;
  mimeType: string;
  size: number;
};
