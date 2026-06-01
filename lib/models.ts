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
    id: 'llama-3.1-nemotron-70b-instruct',
    name: 'Llama 3.1 Nemotron',
    tagline: 'Best for complex reasoning and code',
    category: 'reasoning',
    supportsVision: false,
    nvidiaUrl:
      'https://build.nvidia.com/nvidia/llama-3.1-nemotron-70b-instruct',
  },
  {
    id: 'nemotron-mini-4b-instruct',
    name: 'Nemotron Mini',
    tagline: 'Fast responses, small footprint',
    category: 'chat',
    supportsVision: false,
    nvidiaUrl: 'https://build.nvidia.com/nvidia/nemotron-mini-4b-instruct',
  },
  {
    id: 'cosmos3-nano-reasoner',
    name: 'Cosmos Nano Reasoner',
    tagline: 'Vision + language understanding',
    category: 'vision',
    supportsVision: true,
    nvidiaUrl: 'https://build.nvidia.com/nvidia/cosmos3-nano-reasoner',
  },
];

export function getModelById(id: string): Model | undefined {
  return MODELS.find((m) => m.id === id);
}
