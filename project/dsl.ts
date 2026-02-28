import type { Variable } from "../src/lib/animation"
import { defineDSL } from "./defineDSL"

export const Block = defineDSL<{
  name?: string
  children?: React.ReactNode
}>("Block")

export const Voice = defineDSL<{
  src: string
  volume?: number
  children?: React.ReactNode
}>("Voice")

export const Animation = defineDSL<{
  variableName: string
  initValue: any
  f: (ctx: any, variable: Variable<any>) => Promise<void>
  children?: React.ReactNode
}>("Animation")

export const Parallel = defineDSL<{
  children: React.ReactNode
}>("Parallel")

export const Motion = defineDSL<{
  motion: (variables: Record<string, Variable<any>>, frames: number[], initPsdOption: Record<string, any>, utilOptionDict: Record<string, string>) => Record<string, any>
}>("Motion")
