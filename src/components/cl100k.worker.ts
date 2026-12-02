import { countTokens } from 'gpt-tokenizer/encoding/cl100k_base'
import { countRequests } from './context-token-worker'
countRequests(countTokens)
