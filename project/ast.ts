import type { Variable } from "../src/lib/animation"

export type AST =
  | CharacterNode

export type BlockAST =
  | BlockNode
  | DeclareVariableNode
  | ParallelNode
  | MotionNode
  | VoiceNode

export type DeclareVariableAST =
  | DeclareVariableNode
  | AnimationNode

export type AnimationAST =
  | DeclareVariableNode
  | ParallelNode
  | MotionNode
  | VoiceNode

export type ParallelAST =
  | MotionNode

export interface CharacterNode {
  type: "Character"
  blocks: BlockNode[]
}

// idはblockのインデックス
// ネストされている場合は"0-0"のようにする
// e.g.: id := "0", "1-1", "2-1-3"
export interface BlockNode {
  type: "Block"
  name?: string
  id: string
  body: BlockAST[]
}

export interface VoiceNode {
  type: "Voice"
  src: string
  children: MotionNode[]
}

export interface DeclareVariableNode {
  type: "DeclareVariable"
  variableName: string
  initValue: any
  body: DeclareVariableAST[]
}

export interface AnimationNode {
  type: "Animation"
  f: (ctx: any, variable: Record<string, Variable<any>>) => Promise<void>
  body: AnimationAST[]
}

export interface ParallelNode {
  type: "Parallel"
  children: ParallelAST[]
}

export interface MotionNode {
  type: "Motion"
  motion: (variables: Record<string, Variable<any>>, frames: number[], initPsdOption: Record<string, any>, utilOptionDict: Record<string, string>) => Record<string, any>
}
