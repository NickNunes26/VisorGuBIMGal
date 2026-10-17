export class ModelNotFoundError extends Error {
  constructor(public readonly modelId: string) {
    super(`Model not found: ${modelId}`);
    this.name = "ModelNotFoundError";
  }
}

export class DuplicateModelError extends Error {
  constructor(public readonly modelId: string) {
    super(`Model already registered: ${modelId}`);
    this.name = "DuplicateModelError";
  }
}

export class ModelNotReadyError extends Error {
  constructor(public readonly modelId: string, public readonly status: string) {
    super(`Model ${modelId} is not ready (status: ${status})`);
    this.name = "ModelNotReadyError";
  }
}
