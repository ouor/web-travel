// 픽토그램은 Lucide(ISC). 여기서 부른 것만 빌드에 들어간다
import armchair from 'lucide-static/icons/armchair.svg?raw';
import close from 'lucide-static/icons/x.svg?raw';
import crowd from 'lucide-static/icons/users-round.svg?raw';
import dawn from 'lucide-static/icons/sunrise.svg?raw';
import day from 'lucide-static/icons/sun.svg?raw';
import dusk from 'lucide-static/icons/sunset.svg?raw';
import eye from 'lucide-static/icons/eye.svg?raw';
import fog from 'lucide-static/icons/cloud-fog.svg?raw';
import hand from 'lucide-static/icons/hand.svg?raw';
import jump from 'lucide-static/icons/chevrons-up.svg?raw';
import map from 'lucide-static/icons/map.svg?raw';
import menu from 'lucide-static/icons/menu.svg?raw';
import mouse from 'lucide-static/icons/mouse.svg?raw';
import night from 'lucide-static/icons/moon.svg?raw';
import large from 'lucide-static/icons/move-vertical.svg?raw';
import body from 'lucide-static/icons/person-standing.svg?raw';
import person from 'lucide-static/icons/user-round.svg?raw';
import personAdd from 'lucide-static/icons/user-round-plus.svg?raw';
import play from 'lucide-static/icons/play.svg?raw';
import pointer from 'lucide-static/icons/pointer.svg?raw';
import settings from 'lucide-static/icons/settings.svg?raw';
import sound from 'lucide-static/icons/volume-2.svg?raw';
import mute from 'lucide-static/icons/volume-x.svg?raw';

/** 사람 숨김: Lucide 의 off 아이콘처럼 빗금을 긋는다 */
const crowdOff = crowd.replace('</svg>', '<path d="m2 2 20 20"/></svg>');
export const ICONS = { armchair, body, close, eye, large, crowd, crowdOff, hand, jump, map, menu, mouse, mute, person, personAdd, play, pointer, settings, sound };
/** 시간대의 icon 값. 맵의 lighting 에서 icon 으로 정하고, 없으면 id 나 base 를 쓴다 */
export const TIME_ICONS = { day, dusk, night, dawn, morning: dawn, fog };
export const timeIcon = (t) => TIME_ICONS[t.id] ?? TIME_ICONS[t.icon] ?? day;

/** 픽토그램 버튼. 글자는 화면에 보이지 않고 화면 읽기 프로그램에만 전한다 */
export function button(svg, label, onclick) {
  const b = document.createElement('button'); b.type = 'button'; b.innerHTML = svg ?? ''; b.setAttribute('aria-label', label); b.onclick = onclick; return b;
}
