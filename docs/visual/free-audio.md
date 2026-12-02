# Free speech and transcription previews

Chromium comparison on 2026-12-02 used the four publicly visible pattern thumbnails and the four local production gallery routes. The speech thumbnails show a script editor, example choices, voice selector and generation action. The transcription thumbnails show a sample player with a waveform and a transcription action. The OpenAI transcription thumbnail appears faded. The upstream screenshots are retained outside the repository.

| Local route | Browser interaction and observed result | Public reference |
| --- | --- | --- |
| `#free-basics-generate-speech-openai` | Played the map workshop preset. Edited the script, selected Mica and generated a 4.02 s WAV. Verified actual playback and downloaded the PCM file. | [OpenAI speech](https://www.aisdkagents.com/patterns/basics-generate-speech-openai) |
| `#free-basics-generate-speech-elevenlabs` | Played the map workshop preset. Switched to Cedar and generated the same custom script as a 4.88 s WAV. Verified playback and the WAV header in the download. | [ElevenLabs speech](https://www.aisdkagents.com/patterns/basics-generate-speech-elevenlabs) |
| `#free-basics-transcribe-openai` | Selected the workshop recording, revealed its prepared transcript, then switched to the river recording. Verified that the old transcript cleared, the new text matched, and the 2.28 s recording played. | [OpenAI transcription](https://www.aisdkagents.com/patterns/basics-transcribe-openai) |
| `#free-basics-transcribe-elevenlabs` | Switched and transcribed both workshop and river recordings. The Mica river recording played for 2.04 s with working native playback controls. | [ElevenLabs transcription](https://www.aisdkagents.com/patterns/basics-transcribe-elevenlabs) |

## Audio and runtime

The project wrote three English sentences and synthesized the recordings locally with FFmpeg's Flite filter. Cedar and Mica use the installed RMS and SLT synthetic voices. Six sample MP3s contain the complete spoken sentences. Two additional compressed sound files contain individually synthesized words, letters and digits with sample offsets at 16 kHz. The waveform bars display the measured RMS amplitudes of sequential windows of each sample recording. None of the sounds or UI images were taken from the reference service.

For an edited English script, the browser assembles the bundled word sounds, spells other words letter by letter and reads digits individually. It exports mono 16-bit PCM WAV. Exact presets return their full-sentence MP3. Both local transcription routes reveal the prepared text for the selected sample. The provider-specific upstream server bundles remain available from each route's installation details for developers who need inference on arbitrary recordings.

The browser checks observed positive media playback time on all four production routes, checked each at a 375 px viewport, and saw zero external HTTP requests. No account, microphone permission or speech service is needed for these previews.

## Waveform transport

The public OpenAI and ElevenLabs transcription cards place play, elapsed time, settings and the waveform inside one compact player. Chromium comparison with the earlier local cards showed two competing progress indicators around a native audio control. Both revised transcription routes now present a single measured waveform. Click the waveform or use its arrow keys to seek the original MP3. Open player settings to change the sample, select a playback rate from 0.75× to 2× or download the track. Switching samples clears the previous transcript. The public OpenAI thumbnail shows a faded player. The local player enables seeking once the file's duration is available.

The two routes continue to return prepared transcripts for their three original recordings. Run `CHROMIUM_PATH=/usr/bin/chromium node src/free-blocks/previews/audio.browser.mjs http://127.0.0.1:5173/` to exercise playback, actual seek time, playback rate, transcript replacement and page width in Chromium.

两个合成语音入口还能用设备本地安装的系统音色朗读任意语言文本。系统实际提供离线音色时才显示该选择。两个转录入口在本地服务模式可选择自己的录音文件（最多 8 MiB），并由 Gateway 调用 Whisper 或 Scribe。语音可调用 OpenAI 或 ElevenLabs，成功后可播放与下载。服务端读取凭据，静态 Pages 展示本地示例及自托管使用方法。四个服务接口已用受控响应测过输入字节、限流、失败和返回音频/文字；实际供应商账号、多语种质量仍待验证。
