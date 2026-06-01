// lib/models.ts
export type ModelCategory = 'chat' | 'reasoning' | 'vision';

export interface Model {
  id: string;
  name: string;
  tagline: string;
  category: ModelCategory;
  supportsVision: boolean;
  nvidiaUrl: string;
}

export const MODELS: Model[] = [
  {
    id: 'nvidia/llama-3.3-nemotron-super-49b-v1',
    name: 'Llama 3.3 Nemotron Super',
    tagline: 'Best for complex reasoning and code',
    category: 'reasoning',
    supportsVision: false,
    nvidiaUrl:
      'https://build.nvidia.com/nvidia/llama-3-3-nemotron-super-49b-v1',
  },
  {
    id: 'nvidia/nemotron-mini-4b-instruct',
    name: 'Nemotron Mini',
    tagline: 'Fast responses, small footprint',
    category: 'chat',
    supportsVision: false,
    nvidiaUrl: 'https://build.nvidia.com/nvidia/nemotron-mini-4b-instruct',
  },
  {
    id: 'microsoft/phi-4-multimodal-instruct',
    name: 'Phi-4 Multimodal',
    tagline: 'Vision + language understanding',
    category: 'vision',
    supportsVision: true,
    nvidiaUrl:
      'https://build.nvidia.com/microsoft/phi-4-multimodal-instruct',
  },
];

export function getModelById(id: string): Model | undefined {
  return MODELS.find((m) => m.id === id);
}
