/**
 * Optional Future AI Tutor Extension Interface (Inactive in v0.1.0).
 * Velvet operates completely offline and independently without AI.
 * Future versions may register an external provider implementing this interface.
 */

export class VelvetTutorProvider {
  async explainDiagnostic(_error, _source) {
    return null;
  }

  async suggestPractice(_chapter, _progress) {
    return null;
  }
}

export const defaultTutorProvider = new VelvetTutorProvider();
