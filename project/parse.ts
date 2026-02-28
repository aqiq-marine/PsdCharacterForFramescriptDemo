// parse.ts
import type { ReactNode, ReactElement } from "react"
import type {
  CharacterNode,
  BlockNode,
  BlockAST,
  DeclareVariableAST,
  AnimationAST,
  ParallelAST,
  MotionNode,
  VoiceNode,
  DeclareVariableNode,
  AnimationNode,
  ParallelNode,
} from "./ast"
import "./dsl"

type AnyElement = ReactElement<any, any>

function isElement(node: any): node is AnyElement {
  return node != null && typeof node === "object" && "type" in node && "props" in node
}

function getDslType(el: AnyElement): string | undefined {
  return (el.type as any).__dslType
}

/* =========================
   Entry
========================= */

export function parseCharacter(
  children: ReactNode
): CharacterNode {
  const blocks = parseBlocks(children)

  return {
    type: "Character",
    blocks,
  }
}

/* =========================
   Blocks
========================= */

function parseBlocks(children: ReactNode): BlockNode[] {
  const result: BlockNode[] = []
  let index = 0

  forEachChild(children, (child) => {
    if (!isElement(child)) return

    const type = getDslType(child)
    if (type !== "Block") {
      throw new Error("Character children must be <Block>")
    }

    result.push(parseBlock(child, String(index)))
    index++
  })

  return result
}

function parseBlock(el: AnyElement, id: string): BlockNode {
  const { name, children } = el.props

  return {
    type: "Block",
    name,
    id,
    body: parseBlockBody(children, id),
  }
}

function parseBlockBody(
  children: ReactNode,
  parentId: string
): BlockAST[] {
  const result: BlockAST[] = []
  let index = 0

  forEachChild(children, (child) => {
    if (!isElement(child)) return

    const id = `${parentId}-${index}`
    const type = getDslType(child)

    // =========================
    // DSL ノード
    // =========================
    if (type != null) {
      switch (type) {
        case "Block":
          result.push(parseBlock(child, id))
          break

        case "DeclareVariable":
          result.push(parseDeclareVariable(child))
          break

        case "Parallel":
          result.push(parseParallel(child))
          break

        case "Motion":
          result.push(parseMotion(child))
          break

        case "Voice":
          result.push(parseVoice(child))
          break

        default:
          throw new Error(`Unknown DSL type: ${type}`)
      }

      index++
      return
    }

    // =========================
    // マクロ（DSLでない function component）
    // =========================
    if (typeof child.type === "function") {
      const expanded = child.type(child.props)

      // ReactNode を再帰的にパース
      const expandedAst = parseBlockBody(expanded, id)

      result.push(...expandedAst)
      index++
      return
    }

    // =========================
    // 無効なノード
    // =========================
    throw new Error(
      `Invalid node inside Block: ${String(child.type)}`
    )
  })

  return result
}

function parseDeclareVariable(el: AnyElement): DeclareVariableNode {
  const { variableName, initValue, children } = el.props

  return {
    type: "DeclareVariable",
    variableName: variableName ?? "",
    initValue: initValue,
    body: parseDeclareVariableBody(children),
  }
}

function parseDeclareVariableBody(children: ReactNode): DeclareVariableAST[] {
  const result: DeclareVariableAST[] = []

  forEachChild(children, (child) => {
    if (!isElement(child)) return

    const type = getDslType(child)

    switch (type) {
      case "DeclareVariable":
        result.push(parseDeclareVariable(child))
        break
      case "Animation":
        result.push(parseAnimation(child))
        break

      default:
        throw new Error(`Invalid node inside DeclareVariable: ${type}`)
    }
  })

  return result
}

/* =========================
   Animation
========================= */

function parseAnimation(el: AnyElement): AnimationNode {
  const { f, children } = el.props

  return {
    type: "Animation",
    f,
    body: parseAnimationBody(children),
  }
}

function parseAnimationBody(children: ReactNode): AnimationAST[] {
  const result: AnimationAST[] = []

  forEachChild(children, (child) => {
    if (!isElement(child)) return

    const type = getDslType(child)

    switch (type) {
      case "DeclareVariable":
        result.push(parseDeclareVariable(child))
        break

      case "Parallel":
        result.push(parseParallel(child))
        break

      case "Motion":
        result.push(parseMotion(child))
        break

      case "Voice":
        result.push(parseVoice(child))
        break

      default:
        if (typeof child.type === "function" && type == null) {
          const expanded = child.type(child.props)

          if (!isElement(expanded)) {
            throw new Error(
              "Parallel children must return a <Motion> element"
            )
          }

          const expandedType = getDslType(expanded)
          if (expandedType !== "Motion") {
            throw new Error(
              `Macro must return <Motion>, got <${expandedType ?? "unknown"}>`
            )
          }

          result.push(parseMotion(expanded))
          break
        }

        throw new Error(`Invalid node inside Animation: ${type}`)
    }
  })

  return result
}

function parseParallel(el: AnyElement): ParallelNode {
  const { children } = el.props

  return {
    type: "Parallel",
    children: parseParallelChildren(children),
  }
}

function parseParallelChildren(children: ReactNode): MotionNode[] {
  const result: MotionNode[] = []

  forEachChild(children, (child) => {
    if (!isElement(child)) return

    const type = getDslType(child)
    if (typeof child.type === "function" && type == null) {
      const expanded = child.type(child.props)

      if (!isElement(expanded)) {
        throw new Error(
          "Parallel children must return a <Motion> element"
        )
      }

      const expandedType = getDslType(expanded)
      if (expandedType !== "Motion") {
        throw new Error(
          `Macro must return <Motion>, got <${expandedType ?? "unknown"}>`
        )
      }

      result.push(parseMotion(expanded))
    } else if (type == "Motion") {
      result.push(parseMotion(child))
    } else {
      throw new Error("Voice children must be <Motion>")
    }

  })

  return result
}


/* =========================
   Leaf nodes
========================= */

function parseVoice(el: AnyElement): VoiceNode {
  const { src, children } = el.props

  return {
    type: "Voice",
    src,
    children: parseVoiceChildren(children),
  }
}

function parseVoiceChildren(children: ReactNode): MotionNode[] {
  const result: MotionNode[] = []

  forEachChild(children, (child) => {
    if (!isElement(child)) return

    const type = getDslType(child)
    if (typeof child.type === "function" && type == null) {
      const expanded = child.type(child.props)

      if (!isElement(expanded)) {
        throw new Error(
          "Voice Macro must return a <Motion> element"
        )
      }

      const expandedType = getDslType(expanded)
      if (expandedType !== "Motion") {
        throw new Error(
          `Macro must return <Motion>, got <${expandedType ?? "unknown"}>`
        )
      }

      result.push(parseMotion(expanded))
    } else if (type == "Motion") {
      result.push(parseMotion(child))
    } else {
      throw new Error("Voice children must be <Motion>")
    }

  })

  return result
}

function parseMotion(el: AnyElement): MotionNode {
  const { motion } = el.props

  return {
    type: "Motion",
    motion,
  }
}

/* =========================
   Utils
========================= */

function forEachChild(
  children: ReactNode,
  fn: (child: ReactNode) => void
) {
  if (Array.isArray(children)) {
    children.forEach(fn)
  } else if (children != null) {
    fn(children)
  }
}
