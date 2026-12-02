import type {DemoEntry} from '../catalog-types'
import {PatternChat} from './Chat'
import {FewShot} from './FewShot'

export const chatPatternEntries:DemoEntry[]=[
 {id:'ai-elements-tool',title:'Tool execution',description:'Invoke a local station lookup and inspect the streamed tool state, arguments and result.',Demo:()=> <PatternChat profile="tool"/>,usage:'<PatternChat profile="tool" />'},
 {id:'ai-elements-reasoning-chat',title:'Reasoning chat',description:'Inspect a streamed calculation summary before its final answer.',Demo:()=> <PatternChat profile="reasoning"/>,usage:'<PatternChat profile="reasoning" />'},
 {id:'ai-elements-inline-citation',title:'Inline citations',description:'Open numbered references within a streamed answer to read the supporting source.',Demo:()=> <PatternChat profile="citation"/>,usage:'<PatternChat profile="citation" />'},
 {id:'examples-chat-base-clone',title:'Support chat widget',description:'Ask a local support desk about delivery, returns and account access.',Demo:()=> <PatternChat profile="widget"/>,usage:'<PatternChat profile="widget" />'},
 {id:'ai-sdk-prompt-few-shot',title:'Few-shot prompt editor',description:'Build paired examples, test their behavior, evaluate the result and export a prompt.',Demo:FewShot,usage:'<FewShot />'},
 {id:'ai-sdk-gemini-flash-text',title:'Flash market research',description:'Stream a report and quarterly chart from a small, labeled research fixture.',Demo:()=> <PatternChat profile="market"/>,usage:'<PatternChat profile="market" />'},
]
