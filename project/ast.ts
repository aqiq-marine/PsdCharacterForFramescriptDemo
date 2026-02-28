import type { Variable } from "../src/lib/animation"

export type AST =
  | CharacterNode

export type BlockAST =
  | BlockNode
  | AnimationNode
  | ParallelNode
  | MotionNode
  | VoiceNode

export type AnimationAST =
  | AnimationNode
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

export interface AnimationNode {
  type: "Animation"
  variableName: string
  initValue: any
  f: (ctx: any, variable: Variable<any>) => Promise<void>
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
