import { countTokens } from 'gpt-tokenizer/encoding/o200k_base'
import { countRequests } from './context-token-worker'
countRequests(countTokens)
