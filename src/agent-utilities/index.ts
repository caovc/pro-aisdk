import type {DemoEntry} from '../catalog-types'
import {webEntries} from './web'
import {agentFlowEntries} from './agents'
import {stateEntries} from './stateful'
import {jevEntries} from './jev'
import {fileEntries} from './files'
export const agentUtilityEntries:DemoEntry[]=[...webEntries,...agentFlowEntries,...stateEntries,...jevEntries,...fileEntries]
