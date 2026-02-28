import { useContext, useEffect, useMemo, useRef, useState } from "react"
import { useAnimation, useVariable, type Variable } from "../src/lib/animation"
import { useCurrentFrame, useGlobalCurrentFrame } from "../src/lib/frame"
import { DrawText } from "../src/lib/animation/effect/draw-text"
import { BEZIER_SMOOTH } from "../src/lib/animation/functions"
import { Clip, ClipSequence } from "../src/lib/clip"
import { seconds } from "../src/lib/frame"
import { FillFrame } from "../src/lib/layout/fill-frame"
import { Project, type ProjectSettings } from "../src/lib/project"
import { TimeLine } from "../src/lib/timeline"
import { readPsd, type Psd } from 'ag-psd'
import { getSchema, renderPsd } from 'ag-psd-psdtool'

import { parseCharacter } from "./parse"
import type { AnimationNode, BlockNode, CharacterNode, DeclareVariableNode, MotionNode, ParallelNode, VoiceNode } from "./ast"
import { Sound } from "../src/lib/sound/sound"


type PsdCharacterProps = {
  className: string
  psd: string
  utilPsdOptionDict: Record<string, string>
  block_id: string
  children: React.ReactNode
}

const LoadPsd = async (url: string) => {
    const request = await fetch(url)
    const psd = readPsd(await request.arrayBuffer())
    console.log(getSchema(psd))
    return psd
}

export const PsdCharacter: React.FC<PsdCharacterProps> = (props) => {

  const ast = parseCharacter(props.children)

  const [psd, setPsd] = useState<Psd | null>(null)

  useEffect(() => {
    LoadPsd(props.psd).then(psd => setPsd(psd))
  }, [])


  let cur_block = ast.blocks.find((node) => node.id == props.block_id)
  if (!cur_block) return null;
  let clips = BlockToClips(props.className, cur_block, psd, {}, props.utilPsdOptionDict)
  if (clips.length > 1) {
      clips = clips.map(c => <Clip> {c} </Clip>)
      return <ClipSequence> {clips} </ClipSequence>
  } else {
      return <> {clips} </>
  }
}

const BlockToClips = (
  canvasClassName: string,
  ast: BlockNode,
  psd: Psd,
  initPsdOption: Record<string, any>,
  utilPsdOptionDict: Record<string, string>
) => {
  return (
      ast.body.flatMap((node) => {
        switch (node.type) {
          case "Block":
            return BlockToClips(
              canvasClassName,
              node,
              psd,
              initPsdOption,
              utilPsdOptionDict
            )

          case "DeclareVariable":
            return [DeclareVariableToElement(
              canvasClassName,
              node,
              {},
              {},
              psd,
              initPsdOption,
              utilPsdOptionDict
            )]

          case "Parallel":
            return [ParallelToElement(
              canvasClassName,
              node,
              {},
              psd,
              initPsdOption,
              utilPsdOptionDict
            )]

          case "Motion":
            return [MotionToElement(
              canvasClassName,
              node,
              {},
              psd,
              initPsdOption,
              utilPsdOptionDict
            )]

          case "Voice":
            return [VoiceToElement(
              canvasClassName,
              node,
              {},
              psd,
              initPsdOption,
              utilPsdOptionDict
            )]

          default:
            throw new Error(`Unknown AST node type: ${(node as any).type}`)
        }
      })
  )
}

const DeclareVariableToElement = (
  canvasClassName: string,
  ast: DeclareVariableNode,
  variables: Record<string, Variable<any>>,
  initializingVariables: Record<string, Variable<any>>,
  psd: Psd,
  initPsdOption: Record<string, any>,
  utilPsdOptionDict: Record<string, string>
) => {
    return <DeclareVariableRuntime
        canvasClassName={canvasClassName}
        ast={ast}
        variables={variables}
        initializingVariables={initializingVariables}
        psd={psd}
        initPsdOption={initPsdOption}
        utilPsdOptionDict={utilPsdOptionDict}
    />
}

type DeclareVariableRuntimeProps = {
  canvasClassName: string
  ast: DeclareVariableNode
  variables: Record<string, Variable<any>>
  initializingVariables: Record<string, Variable<any>>
  psd: Psd
  initPsdOption: Record<string, any>
  utilPsdOptionDict: Record<string, string>
}

export const DeclareVariableRuntime: React.FC<DeclareVariableRuntimeProps> = (props) => {

    const variable = useVariable(props.ast.initValue)

    const newInitializingVariables = {...props.initializingVariables, [props.ast.variableName]: variable}


    return (
        <>
            {props.ast.body.map((node) => {
                switch (node.type) {
                  case "DeclareVariable":
                    return DeclareVariableToElement(
                      props.canvasClassName,
                      node,
                      props.variables,
                      newInitializingVariables,
                      props.psd,
                      props.initPsdOption,
                      props.utilPsdOptionDict
                    )
                  case "Animation":
                    return AnimationToElement(
                      props.canvasClassName,
                      node,
                      props.variables,
                      newInitializingVariables,
                      props.psd,
                      props.initPsdOption,
                      props.utilPsdOptionDict
                    )
                  default:
                    throw new Error(`Unknown AST node type: ${(node as any).type}`)
                }

            })}
        </>
    )
}

const AnimationToElement = (
  canvasClassName: string,
  ast: AnimationNode,
  variables: Record<string, Variable<any>>,
  initializingVariables: Record<string, Variable<any>>,
  psd: Psd,
  initPsdOption: Record<string, any>,
  utilPsdOptionDict: Record<string, string>
) => {
    return <AnimationRuntime
        canvasClassName={canvasClassName}
        ast={ast}
        initializingVariables={initializingVariables}
        variables={variables}
        psd={psd}
        initPsdOption={initPsdOption}
        utilPsdOptionDict={utilPsdOptionDict}
    />
}

type AnimationRuntimeProps = {
  canvasClassName: string
  ast: AnimationNode
  variables: Record<string, Variable<any>>
  initializingVariables: Record<string, Variable<any>>
  psd: Psd
  initPsdOption: Record<string, any>
  utilPsdOptionDict: Record<string, string>
}

export const AnimationRuntime: React.FC<AnimationRuntimeProps> = (props) => {


    useAnimation(async (ctx) => {
        await props.ast.f(ctx, props.initializingVariables)
    }, [])

    const variables = {...props.variables, ...props.initializingVariables}

    const body = props.ast.body.map((node) => {
            switch (node.type) {
              case "DeclareVariable":
                return DeclareVariableToElement(
                  props.canvasClassName,
                  node,
                  variables,
                  {},
                  props.psd,
                  props.initPsdOption,
                  props.utilPsdOptionDict
                )
              case "Parallel":
                return ParallelToElement(
                  props.canvasClassName,
                  node,
                  variables,
                  props.psd,
                  props.initPsdOption,
                  props.utilPsdOptionDict
                )
              case "Motion":
                return MotionToElement(
                  props.canvasClassName,
                  node,
                  variables,
                  props.psd,
                  props.initPsdOption,
                  props.utilPsdOptionDict
                )
              case "Voice":
                return VoiceToElement(
                  props.canvasClassName,
                  node,
                  variables,
                  props.psd,
                  props.initPsdOption,
                  props.utilPsdOptionDict
                )
              default:
                throw new Error(`Unknown AST node type: ${(node as any).type}`)
            }

        })

    if (body.length > 1) {
        return <ClipSequence> {body.map(c => <Clip> {c} </Clip>)} </ClipSequence>
    } else {
        return <> {body} </>
    }
}

const ParallelToElement = (
  canvasClassName: string,
  ast: ParallelNode,
  variables: Record<string, Variable<any>>,
  psd: Psd,
  initPsdOption: Record<string, any>,
  utilPsdOptionDict: Record<string, string>
) => {
    const func = ast.children.reduce((acc, node) => {
        return (variables, frames, initPsdOption, utilPsdOptionDict) => {
            return node.motion(variables, frames, acc(variables, frames, initPsdOption, utilPsdOptionDict), utilPsdOptionDict)
        }
    }, (_v, _f, initPsdOption, _u) => {return initPsdOption})
    const node = { type: 'Motion', motion: func} as MotionNode
    return (
        <>
            {
                MotionToElement(canvasClassName, node, variables, psd, initPsdOption, utilPsdOptionDict)
            }
        </>
    )
}


const MotionToElement = (
  canvasClassName: string,
  ast: MotionNode,
  variables: Record<string, Variable<any>>,
  psd: Psd,
  initPsdOption: Record<string, any>,
  utilPsdOptionDict: Record<string, string>
) => {
    return <MotionRuntime
        canvasClassName={canvasClassName}
        ast={ast}
        variables={variables}
        psd={psd}
        initPsdOption={initPsdOption}
        utilPsdOptionDict={utilPsdOptionDict}
    />
}

type MotionRuntimeProps = {
  canvasClassName: string
  ast: MotionNode
  variables: Record<string, Variable<any>>
  psd: Psd
  initPsdOption: Record<string, any>
  utilPsdOptionDict: Record<string, string>
}

export const MotionRuntime: React.FC<MotionRuntimeProps> = (props) => {
    const frame = useCurrentFrame();
    const globalFrame = useGlobalCurrentFrame();

    const canvasRef = useRef<HTMLCanvasElement>(null);
    if (!props.psd) return;

    let options = structuredClone(props.initPsdOption)

    if (props.ast.motion) {
        options = props.ast.motion(props.variables, [frame, globalFrame], props.initPsdOption, props.utilPsdOptionDict)
    }

    renderPsd(props.psd, options, {canvas: canvasRef.current})
    return <canvas className={props.canvasClassName} ref={canvasRef} />
}


const VoiceToElement = (
  canvasClassName: string,
  ast: VoiceNode,
  variables: Record<string, Variable<any>>,
  psd: Psd,
  initPsdOption: Record<string, any>,
  utilPsdOptionDict: Record<string, string>
) => {
    const func = ast.children.reduce((acc, node) => {
        return (variables, frames, initPsdOption, utilPsdOptionDict) => {
            return node.motion(variables, frames, acc(variables, frames, initPsdOption, utilPsdOptionDict), utilPsdOptionDict)
        }
    }, (_v, _f, initPsdOption, _u) => {return initPsdOption})
    const node = { type: 'Motion', motion: func} as MotionNode
    return (
        <Clip>
            <Sound sound={ast.src}/>
            {
                MotionToElement(canvasClassName, node, variables, psd, initPsdOption, utilPsdOptionDict)
            }
        </Clip>
    )
}
