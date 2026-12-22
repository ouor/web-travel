# web-travel

브라우저에서 여덟 곳의 3D 풍경을 천천히 걷는 웹 페이지예요. 설치 없이 바로 열려요.

**[travel.ouor.me](https://travel.ouor.me)**

![눈골마을](src/maps/nungol/thumb.webp)

## 맵

| | |
| --- | --- |
| ![](src/maps/nungol/thumb.webp)<br>**눈골마을**<br>눈 내리는 시골 마을 | ![](src/maps/byeolbit/thumb.webp)<br>**별빛호수**<br>얼어붙은 호수 위로 별이 쏟아지는 밤 |
| ![](src/maps/gangnam/thumb.webp)<br>**테헤란로**<br>강남역에서 삼성역까지, 비에 젖은 도심 | ![](src/maps/hanabi/thumb.webp)<br>**여름 불꽃축제**<br>일본 시골 강가의 노점과 불꽃놀이 |
| ![](src/maps/haison/thumb.webp)<br>**잊힌 마을**<br>숲에 잠긴 일본 폐마을과 폐신사 | ![](src/maps/canada/thumb.webp)<br>**단풍 원시림**<br>캐나다의 오래된 가을 숲 |
| ![](src/maps/shinjuku/thumb.webp)<br>**신주쿠역**<br>밤거리와 개찰구, 탈 수 있는 열차 | ![](src/maps/gyeongbu/thumb.webp)<br>**경부선 열차**<br>서울에서 부산까지 달리는 기차 안 |
| ![](src/maps/taecho/thumb.webp)<br>**태초의 지구**<br>생명이 막 나타난 온천 골짜기와 화산 바다 | ![](src/maps/mill/thumb.webp)<br>**증기의 도시**<br>산업혁명기 영국의 운하와 면직 공장 |
| ![](src/maps/skyisle/thumb.webp)<br>**하늘섬**<br>구름바다 위에 떠 있는 고목과 마을 | |

## 조작

| | 컴퓨터 | 휴대폰 |
| --- | --- | --- |
| 걷기 | `W` `A` `S` `D` | 화면 왼쪽을 누른 채 밀기 |
| 달리기 | `Shift` | 더 멀리 밀기 |
| 둘러보기 | 마우스 | 화면 오른쪽을 밀기 |
| 뛰기 | `Space` | 화살표 버튼 |
| 날기 | `Space` 두 번 | 화살표 버튼 두 번 |
| 앉기, 일어나기 | `E` | 메뉴 |
| 손 흔들기 | `R` | 메뉴 |
| 1인칭, 3인칭 | `Tab` | 메뉴 |
| 시간대 바꾸기 | `1` `2` `3` | 메뉴 |
| 메뉴 | `Esc` | 오른쪽 위 버튼 |

메뉴에서 맵과 캐릭터, 시간대, 소리를 바꿔요. 오가는 사람은 기본으로 숨겨져 있고 설정에서 켤 수 있어요. 가지고 있는 VRM 파일을 화면에 끌어다 놓으면 그 캐릭터로 걸을 수 있어요. 키는 자동으로 맞춰지고, 메뉴에서 더 크거나 작게 바꿀 수 있어요. 끌어다 놓은 파일은 서버로 보내지 않아요.

## 직접 실행하기

Node.js 와 pnpm 이 필요해요.

```sh
pnpm install
pnpm dev
```

VRM 캐릭터는 저장소에 들어 있지 않아요. 이용 조건을 확인한 `.vrm` 파일을 `characters/` 에 넣으면 메뉴에 나와요.

## 맵과 캐릭터 추가하기

`src/maps/_template/` 을 복사하면 새 맵이 목록에 자동으로 올라가요. 자세한 방법은 [docs/확장하기.md](docs/확장하기.md), 화면 원칙은 [docs/디자인.md](docs/디자인.md) 에 있어요.

| 위치 | 역할 |
| --- | --- |
| `src/engine/` | 렌더링, 카메라, 입력, 캐릭터 동작, 소리 |
| `src/kit/`, `src/lib/` | 여러 맵이 함께 쓰는 부품과 도구 |
| `src/maps/` | 맵 |
| `src/ui/` | 메뉴와 픽토그램 |
| `worker/` | R2 의 캐릭터를 내려주는 Cloudflare Worker |
| `tools/` | 화면 촬영과 자동 점검 |

풍경은 모델 파일 없이 코드로 만들고, 소리도 코드로 합성해요.

## 배포

Cloudflare Workers 에 올리고, 캐릭터는 R2 버킷에서 받아요. 주소와 버킷 이름은 `cloudflare.config.ts` 에서 바꿔요.

```sh
pnpm run deploy
```

## 라이선스

코드는 [MIT](LICENSE) 예요. [three.js](https://threejs.org) 와 [three-vrm](https://github.com/pixiv/three-vrm)(MIT), [Lucide](https://lucide.dev) 아이콘(ISC), 고운바탕 글꼴(OFL-1.1)을 써요. VRM 캐릭터에는 각 파일의 이용 조건이 따로 적용돼요. 기본 캐릭터는 VRoid 의 샘플 모델 AvatarSample_A 예요([파일](https://github.com/madjin/vrm-samples), [이용 조건](https://vroid.pixiv.help/hc/en-us/articles/4402394424089)).
