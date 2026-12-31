import { useEffect, useLayoutEffect, useRef } from 'react';
import '../../theme/actions.css';
import { createPortal } from 'react-dom';
import { ToolIcon } from '../../app/ToolIcon.js';
import { cssVariables } from '../../theme/index.js';
import type { FileAction } from './actions.js';

export interface MenuPosition { x: number; y: number }
export function ResourceMenu({ position, actions, close }: { position: MenuPosition | undefined; actions: FileAction[]; close(focus: boolean): void }) {
  useLongPress();
  return position ? createPortal(<MenuPopup position={position} actions={actions} close={close}/>, document.body) : null;
}
// Delegate once per listing; a touch scroll, second finger or native menu cancels the timer.
function useLongPress() {
  useEffect(() => {
    let timer: number | undefined, pointer: PointerEvent | undefined;
    let held: HTMLElement | undefined;
    const cancel = () => { window.clearTimeout(timer); pointer = undefined; };
    const start = (event: PointerEvent) => {
      cancel(); held = undefined;
      if (event.pointerType !== 'touch' || !event.isPrimary || !(event.target instanceof Element)) return;
      if (event.target.closest('input,label,[data-resource-menu],.thumbnail-failure')) return;
      const row = event.target.closest<HTMLElement>('.file-table tr[data-row-key],.file-tiles .thumbnail-card');
      const button = row?.querySelector<HTMLButtonElement>('[data-resource-menu]');
      if (!row || !button) return;
      pointer = event;
      timer = window.setTimeout(() => {
        if (!button.isConnected) return;
        held = row;
        button.click();
      }, 550);
    };
    const move = (event: PointerEvent) => {
      if (pointer && Math.hypot(event.clientX - pointer.clientX, event.clientY - pointer.clientY) > 10) cancel();
    };
    const suppress = (event: MouseEvent) => {
      if (event.type === 'contextmenu' && pointer && event.target instanceof Element) {
        held = event.target.closest<HTMLElement>('.file-table tr[data-row-key],.file-tiles .thumbnail-card') ?? undefined;
        cancel();
        return; // FileListing handles the native menu; still suppress its following click.
      }
      cancel();
      if (!held || !(event.target instanceof Node) || !held.contains(event.target)) return;
      if (event.type === 'click' && !event.detail) return;
      event.preventDefault(); event.stopPropagation();
    };
    const controller = new AbortController();
    const options = {capture:true, signal:controller.signal};
    document.addEventListener('pointerdown', start, options);
    document.addEventListener('pointermove', move, options);
    document.addEventListener('pointerup', cancel, options);
    document.addEventListener('pointercancel', cancel, options);
    document.addEventListener('scroll', cancel, options);
    document.addEventListener('contextmenu', suppress, options);
    document.addEventListener('click', suppress, options);
    window.addEventListener('blur', cancel, options);
    return () => { cancel(); controller.abort(); };
  }, []);
}
function MenuPopup({position,actions,close}:{position:MenuPosition;actions:FileAction[];close(focus:boolean):void}){
  const root=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const element=root.current;if(!element)return;const box=element.getBoundingClientRect();
    element.style.left=Math.max(8,Math.min(position.x,window.innerWidth-box.width-8))+'px';
    element.style.top=Math.max(8,Math.min(position.y,window.innerHeight-box.height-8))+'px';
    (element.querySelector<HTMLButtonElement>('button:not(:disabled)')??element).focus({preventScroll:true});
  },[position]);
  useEffect(()=>{
    const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))close(false);};
    const resize=()=>close(false);const scroll=(event:Event)=>{if(!(event.target instanceof Node)||!root.current?.contains(event.target))close(false);};
    document.addEventListener('pointerdown',outside);window.addEventListener('resize',resize);window.addEventListener('scroll',scroll,true);
    return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',resize);window.removeEventListener('scroll',scroll,true);};
  },[close]);
  return <div ref={root} className="resource-menu file-actions-popup" role="menu" aria-label="檔案操作" tabIndex={-1} style={{...cssVariables,left:position.x,top:position.y}} onContextMenu={event=>event.preventDefault()} onKeyDown={event=>{
    if(event.key==='Escape'||event.key==='Tab'){event.preventDefault();event.stopPropagation();close(true);return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    event.preventDefault();const items=Array.from(root.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]);if(!items.length)return;
    const current=items.findIndex(item=>item===document.activeElement),index=event.key==='Home'?0:event.key==='End'?items.length-1:(current+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[index]?.focus();
  }}>{actions.map(action=><button role="menuitem" tabIndex={-1} type="button" key={action.key} title={action.name} aria-label={action.name} disabled={action.disabled} className={action.key==='trash'?'danger':undefined} onClick={()=>{close(true);if(!action.disabled)action.run();}}><ToolIcon name={action.icon}/><span>{action.name}</span></button>)}</div>;
}