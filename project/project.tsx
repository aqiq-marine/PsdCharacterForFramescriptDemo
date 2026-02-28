import { useContext, useEffect, useRef, useState } from "react"
import { useAnimation, useVariable } from "../src/lib/animation"
import { DrawText } from "../src/lib/animation/effect/draw-text"
import { BEZIER_SMOOTH } from "../src/lib/animation/functions"
import { Clip, ClipSequence, useClipRange } from "../src/lib/clip"
import { seconds } from "../src/lib/frame"
import { framesToSeconds } from "../src/lib/audio"
import { FillFrame } from "../src/lib/layout/fill-frame"
import { Project, type ProjectSettings } from "../src/lib/project"
import { TimeLine } from "../src/lib/timeline"
import { readPsd, type Psd } from 'ag-psd'
import { getSchema, renderPsd } from 'ag-psd-psdtool'

import PsdA from '/assets/フリー.psd?url'
import PsdB from '/assets/フリー2.psd?url'

import lipsyncA1 from '/assets/haruka1.json'
import lipsyncA2 from '/assets/haruka2.json'
import lipsyncA3 from '/assets/haruka3.json'

import lipsyncB1 from '/assets/ayumi1.json'
import lipsyncB2 from '/assets/ayumi2.json'

import { PsdCharacter } from './PsdCharacter'
import { Block, Animation, Parallel, Motion, Voice, DeclareVariable } from './dsl'

const voiceA1 = 'assets/haruka1.wav'
const voiceA2 = 'assets/haruka2.wav'
const voiceA3 = 'assets/haruka3.wav'

const voiceB1 = 'assets/ayumi1.wav'
const voiceB2 = 'assets/ayumi2.wav'

export const PROJECT_SETTINGS: ProjectSettings = {
    name: "framescript-template",
    width: 1920,
    height: 1080,
    fps: 60,
}

const calcEyeState = () => {
    const single_motion: [number, string][] = [
        [1, "eyeMidOpen"],
        [2, "eyeMidClose"],
        [3, "eyeClose"],
        [2, "eyeMidClose"],
        [1, "eyeMidOpen"],
    ]

    const openTime = () => Math.ceil(Math.random() * 200) + 100
    // const openTime = () => 200
    const motion_loop: [number, string][] = [
        [openTime(), "eyeOpen"],
        ...single_motion
    ]

    const blink_motion: string[] = []
    for (let item of motion_loop) {
        for (let i = 0; i < item[0]; i++) {
            blink_motion.push(item[1])
        }
    }

    return (frame: number) => {
        const seek = frame % blink_motion.length
        return blink_motion[seek]
    }
}

const Blink = ({blinker}) => {
    return (
        <Motion motion={(_v, frames, initOpts, utilDict) => {
            let state = blinker(frames[0])
            // eyeがあったらenum
            // 無ければbooleanで制御
            if (utilDict.eye) {
                return {...initOpts, [utilDict.eye]: utilDict[state]}
            } else if (state == utilDict.eyeDefault) {
                return {...initOpts, [utilDict.eyeDefault]: true}
            } else {
                return {
                    ...initOpts,
                    [utilDict.eyeDefault]: false,
                    [utilDict[state]]: true
                }

            }
        }} />
    )

}

const LipSync = ({src}) => (
    <Motion motion={(_v, frames, initPsdOpts, utilDict) => {
        let time  = framesToSeconds(frames[0])
        let mouth = utilDict.mouthDefault

        for (let queue of src.mouthCues) {
            if (queue.start <= time && time < queue.end) {
                if (queue.value == 'A') {
                    mouth = utilDict.mouthA
                } else if (queue.value == 'C') {
                    mouth = utilDict.mouthE
                } else if (queue.value == 'D') {
                    mouth = utilDict.mouthA
                } else if (queue.value == 'E') {
                    mouth = utilDict.mouthO
                } else if (queue.value == 'F') {
                    mouth = utilDict.mouthU
                } else if (queue.value == 'F') {
                    mouth = utilDict.mouthU
                } else if (queue.value == 'X') {
                    mouth = utilDict.mouthX
                } else {
                    mouth = utilDict.mouthI
                }
                break
            }
        }
        let option = initPsdOpts
        // mouthがあったらenum
        // 無ければbooleanで制御
        if (utilDict.mouth) {
            option = {...initPsdOpts, [utilDict.mouth]: mouth}
        } else {
            if (mouth == utilDict.mouthDefault) {
                option = {...initPsdOpts, [mouth]: true}
            } else {
                option = {...initPsdOpts, [mouth]: true, [utilDict.mouthDefault]: false}
            }
        }
        return option
    }} />
)

const MyClock = () => (
    <Motion motion={(variables, frames, _i, _u) => {
        // let theta = variables["theta"].get(frames[0])
        const theta = framesToSeconds(frames[1]) * 2 * Math.PI
        const a = Math.floor(theta / (2 * Math.PI) * 12) % 12 + 1
        if (a == 1) {
            return {}
        } else {
            return {
                "小物/時計/長針/1": false,
                ["小物/時計/長針/" + String(a)]: true,
            }
        }
    }}/>
)

const ManualClock = () => (
    <Motion motion={(variables, frames, _i, _u) => {
        let theta = variables["theta"].get(frames[0])
        const a = Math.floor(theta / (2 * Math.PI) * 12) % 12 + 1
        if (a == 1) {
            return {}
        } else {
            return {
                "小物/時計/長針/1": false,
                ["小物/時計/長針/" + String(a)]: true,
            }
        }
    }}/>
)


const haruka = (block_id: string) => {
    const mouthPrefix = "顔パーツ/口/"
    const eyePrefix = "顔パーツ/目/"
    const utilPsdOptionDict = {
        eyeDefault: eyePrefix + "開き",
        eyeOpen: eyePrefix + "開き",
        eyeMidOpen: eyePrefix + "やや開き",
        eyeMidClose: eyePrefix + "やや閉じ",
        eyeClose: eyePrefix + "閉じ",

        mouthA: mouthPrefix + "あ",
        mouthI: mouthPrefix + "い",
        mouthU: mouthPrefix + "う",
        mouthE: mouthPrefix + "え",
        mouthO: mouthPrefix + "お",
        mouthX: mouthPrefix + "閉じ",
        mouthDefault: mouthPrefix + "閉じ",
    }
    const blinker1 = calcEyeState()
    const blinker2 = calcEyeState()
    const blinker3 = calcEyeState()
    const blinker4 = calcEyeState()
    return (
        <PsdCharacter className="haruka" psd={PsdB} utilPsdOptionDict={utilPsdOptionDict} block_id={block_id}>
            <Block name="default">
                <Parallel>
                    <MyClock/>
                    <Blink blinker={blinker1}/>
                </Parallel>
            </Block>
            <Block>
                <Voice src={voiceA1}>
                    <MyClock/>
                    <Blink blinker={blinker2}/>
                    <LipSync src={lipsyncA1}/>
                </Voice>
                <DeclareVariable variableName="theta" initValue={2*Math.PI}>
                  <Animation f={async (ctx, variable) => {
                      await ctx.move(variable["theta"]).to(0, seconds(1.25), BEZIER_SMOOTH)

                  }}>
                      <Parallel>
                        <ManualClock/>
                        <Blink blinker={blinker2}/>
                        <LipSync src={lipsyncA1}/>
                      </Parallel>
                  </Animation>
                </DeclareVariable>
            </Block>
            <Block>
                <Voice src={voiceA2}>
                    <MyClock/>
                    <Blink blinker={blinker3}/>
                    <LipSync src={lipsyncA2}/>
                </Voice>
            </Block>
            <Block>
                <Voice src={voiceA3}>
                    <MyClock/>
                    <Blink blinker={blinker4}/>
                    <LipSync src={lipsyncA3}/>
                </Voice>
            </Block>
        </PsdCharacter>
    )
}


const ayumi = (block_id: string) => {
    const mouthPrefix = "顔パーツ/口/"
    const eyePrefix = "顔パーツ/目/"
    const utilPsdOptionDict = {
        eyeDefault: eyePrefix + "開き",
        eyeOpen: eyePrefix + "開き",
        eyeMidOpen: eyePrefix + "やや開き",
        eyeMidClose: eyePrefix + "やや閉じ",
        eyeClose: eyePrefix + "閉じ",

        mouthA: mouthPrefix + "あ",
        mouthI: mouthPrefix + "い",
        mouthU: mouthPrefix + "う",
        mouthE: mouthPrefix + "え",
        mouthO: mouthPrefix + "お",
        mouthX: mouthPrefix + "閉じ",
        mouthDefault: mouthPrefix + "閉じ",
    }
    const blinker1 = calcEyeState()
    const blinker2 = calcEyeState()
    const blinker3 = calcEyeState()
    return (
        <PsdCharacter className="ayumi" psd={PsdA} utilPsdOptionDict={utilPsdOptionDict} block_id={block_id}>
            <Block name="default">
                <Blink blinker={blinker1}/>
            </Block>
            <Block>
                <Voice src={voiceB1}>
                    <Blink blinker={blinker2}/>
                    <LipSync src={lipsyncB1}/>
                </Voice>
            </Block>
            <Block>
                <Voice src={voiceB2}>
                    <Blink blinker={blinker3}/>
                    <LipSync src={lipsyncB2}/>
                </Voice>
            </Block>
        </PsdCharacter>
    )
}

const CharacterManager = ({characters}) => {
    const haruka = characters[0]
    const ayumi = characters[1]

    let isHarukaSpeaking = true
    const harukaDefault = "0"
    const ayumiDefault = "0"
    let curharukaBlockId = 1
    let curAyumiBlockId = 1
    let result = []

    for (let phase = 1; phase < 6; phase++) {
        if (isHarukaSpeaking) {
            result.push(
                <Clip>
                    {haruka(curharukaBlockId)}
                    {ayumi(harukaDefault)}
                </Clip>
            )
            curharukaBlockId += 1
        } else {
            result.push(
                <Clip>
                    {haruka(ayumiDefault)}
                    {ayumi(String(curAyumiBlockId))}
                </Clip>
            )
            curAyumiBlockId += 1
        }
        isHarukaSpeaking = !isHarukaSpeaking
    }

    return (
        <ClipSequence>
            {result}
        </ClipSequence>
    )
}

export const PROJECT = () => {
  return (
    <Project>
      <TimeLine>
        <FillFrame>
            <CharacterManager characters={[haruka, ayumi]}/>
        </FillFrame>
      </TimeLine>
    </Project>
  )
}
