export class UnsupportedFileError extends Error {
  constructor(name: string) { super(`Unsupported file: ${name}. Use PDF, Word (.docx) or PowerPoint (.pptx).`); }
}
export class FileTooLargeError extends Error {
  constructor() { super('That file is over 25 MB.'); }
}
