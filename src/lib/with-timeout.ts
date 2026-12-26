export class TimeoutError extends Error {
    override name = 'TimeoutError';
  }
  
  /** Stops the screen waiting for ever. The server request itself is not cancelled. */
  export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new TimeoutError()), ms);
      work.then(resolve, reject).finally(() => clearTimeout(timer));
    });
  }