import { indexSources, type Source } from './knowledge-model'

self.onmessage = (event: MessageEvent<Source[]>) => self.postMessage(indexSources(event.data))
