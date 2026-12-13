/*!
MIT License

Copyright (c) 2023 Sebastian Schneider
Copyright (c) 2026 Tim Laing

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
/*!
Third-party component: Home Assistant Frontend color helpers
Source: https://github.com/home-assistant/frontend/blob/8fed3ac0c87b48c24f9ca7d3c02697db7a5846c8/src/common/color/compute-color.ts
Unmodified upstream source; bundled/minified with esbuild.
Licensed under Apache-2.0:

Apache License
==============

_Version 2.0, January 2004_
_&lt;<http://www.apache.org/licenses/>&gt;_

### Terms and Conditions for use, reproduction, and distribution

#### 1. Definitions

“License” shall mean the terms and conditions for use, reproduction, and
distribution as defined by Sections 1 through 9 of this document.

“Licensor” shall mean the copyright owner or entity authorized by the copyright
owner that is granting the License.

“Legal Entity” shall mean the union of the acting entity and all other entities
that control, are controlled by, or are under common control with that entity.
For the purposes of this definition, “control” means **(i)** the power, direct or
indirect, to cause the direction or management of such entity, whether by
contract or otherwise, or **(ii)** ownership of fifty percent (50%) or more of the
outstanding shares, or **(iii)** beneficial ownership of such entity.

“You” (or “Your”) shall mean an individual or Legal Entity exercising
permissions granted by this License.

“Source” form shall mean the preferred form for making modifications, including
but not limited to software source code, documentation source, and configuration
files.

“Object” form shall mean any form resulting from mechanical transformation or
translation of a Source form, including but not limited to compiled object code,
generated documentation, and conversions to other media types.

“Work” shall mean the work of authorship, whether in Source or Object form, made
available under the License, as indicated by a copyright notice that is included
in or attached to the work (an example is provided in the Appendix below).

“Derivative Works” shall mean any work, whether in Source or Object form, that
is based on (or derived from) the Work and for which the editorial revisions,
annotations, elaborations, or other modifications represent, as a whole, an
original work of authorship. For the purposes of this License, Derivative Works
shall not include works that remain separable from, or merely link (or bind by
name) to the interfaces of, the Work and Derivative Works thereof.

“Contribution” shall mean any work of authorship, including the original version
of the Work and any modifications or additions to that Work or Derivative Works
thereof, that is intentionally submitted to Licensor for inclusion in the Work
by the copyright owner or by an individual or Legal Entity authorized to submit
on behalf of the copyright owner. For the purposes of this definition,
“submitted” means any form of electronic, verbal, or written communication sent
to the Licensor or its representatives, including but not limited to
communication on electronic mailing lists, source code control systems, and
issue tracking systems that are managed by, or on behalf of, the Licensor for
the purpose of discussing and improving the Work, but excluding communication
that is conspicuously marked or otherwise designated in writing by the copyright
owner as “Not a Contribution.”

“Contributor” shall mean Licensor and any individual or Legal Entity on behalf
of whom a Contribution has been received by Licensor and subsequently
incorporated within the Work.

#### 2. Grant of Copyright License

Subject to the terms and conditions of this License, each Contributor hereby
grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free,
irrevocable copyright license to reproduce, prepare Derivative Works of,
publicly display, publicly perform, sublicense, and distribute the Work and such
Derivative Works in Source or Object form.

#### 3. Grant of Patent License

Subject to the terms and conditions of this License, each Contributor hereby
grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free,
irrevocable (except as stated in this section) patent license to make, have
made, use, offer to sell, sell, import, and otherwise transfer the Work, where
such license applies only to those patent claims licensable by such Contributor
that are necessarily infringed by their Contribution(s) alone or by combination
of their Contribution(s) with the Work to which such Contribution(s) was
submitted. If You institute patent litigation against any entity (including a
cross-claim or counterclaim in a lawsuit) alleging that the Work or a
Contribution incorporated within the Work constitutes direct or contributory
patent infringement, then any patent licenses granted to You under this License
for that Work shall terminate as of the date such litigation is filed.

#### 4. Redistribution

You may reproduce and distribute copies of the Work or Derivative Works thereof
in any medium, with or without modifications, and in Source or Object form,
provided that You meet the following conditions:

* **(a)** You must give any other recipients of the Work or Derivative Works a copy of
this License; and
* **(b)** You must cause any modified files to carry prominent notices stating that You
changed the files; and
* **(c)** You must retain, in the Source form of any Derivative Works that You distribute,
all copyright, patent, trademark, and attribution notices from the Source form
of the Work, excluding those notices that do not pertain to any part of the
Derivative Works; and
* **(d)** If the Work includes a “NOTICE” text file as part of its distribution, then any
Derivative Works that You distribute must include a readable copy of the
attribution notices contained within such NOTICE file, excluding those notices
that do not pertain to any part of the Derivative Works, in at least one of the
following places: within a NOTICE text file distributed as part of the
Derivative Works; within the Source form or documentation, if provided along
with the Derivative Works; or, within a display generated by the Derivative
Works, if and wherever such third-party notices normally appear. The contents of
the NOTICE file are for informational purposes only and do not modify the
License. You may add Your own attribution notices within Derivative Works that
You distribute, alongside or as an addendum to the NOTICE text from the Work,
provided that such additional attribution notices cannot be construed as
modifying the License.

You may add Your own copyright statement to Your modifications and may provide
additional or different license terms and conditions for use, reproduction, or
distribution of Your modifications, or for any such Derivative Works as a whole,
provided Your use, reproduction, and distribution of the Work otherwise complies
with the conditions stated in this License.

#### 5. Submission of Contributions

Unless You explicitly state otherwise, any Contribution intentionally submitted
for inclusion in the Work by You to the Licensor shall be under the terms and
conditions of this License, without any additional terms or conditions.
Notwithstanding the above, nothing herein shall supersede or modify the terms of
any separate license agreement you may have executed with Licensor regarding
such Contributions.

#### 6. Trademarks

This License does not grant permission to use the trade names, trademarks,
service marks, or product names of the Licensor, except as required for
reasonable and customary use in describing the origin of the Work and
reproducing the content of the NOTICE file.

#### 7. Disclaimer of Warranty

Unless required by applicable law or agreed to in writing, Licensor provides the
Work (and each Contributor provides its Contributions) on an “AS IS” BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied,
including, without limitation, any warranties or conditions of TITLE,
NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A PARTICULAR PURPOSE. You are
solely responsible for determining the appropriateness of using or
redistributing the Work and assume any risks associated with Your exercise of
permissions under this License.

#### 8. Limitation of Liability

In no event and under no legal theory, whether in tort (including negligence),
contract, or otherwise, unless required by applicable law (such as deliberate
and grossly negligent acts) or agreed to in writing, shall any Contributor be
liable to You for damages, including any direct, indirect, special, incidental,
or consequential damages of any character arising as a result of this License or
out of the use or inability to use the Work (including but not limited to
damages for loss of goodwill, work stoppage, computer failure or malfunction, or
any and all other commercial damages or losses), even if such Contributor has
been advised of the possibility of such damages.

#### 9. Accepting Warranty or Additional Liability

While redistributing the Work or Derivative Works thereof, You may choose to
offer, and charge a fee for, acceptance of support, warranty, indemnity, or
other liability obligations and/or rights consistent with this License. However,
in accepting such obligations, You may act only on Your own behalf and on Your
sole responsibility, not on behalf of any other Contributor, and only if You
agree to indemnify, defend, and hold each Contributor harmless for any liability
incurred by, or claims asserted against, such Contributor by reason of your
accepting any such warranty or additional liability.

_END OF TERMS AND CONDITIONS_

### APPENDIX: How to apply the Apache License to your work

To apply the Apache License to your work, attach the following boilerplate
notice, with the fields enclosed by brackets `[]` replaced with your own
identifying information. (Don't include the brackets!) The text should be
enclosed in the appropriate comment syntax for the file format. We also
recommend that a file or class name and description of purpose be included on
the same “printed page” as the copyright notice for easier identification within
third-party archives.

    Copyright [yyyy] [name of copyright owner]

    Licensed under the Apache License, Version 2.0 (the "License");
    you may not use this file except in compliance with the License.
    You may obtain a copy of the License at

      http://www.apache.org/licenses/LICENSE-2.0

    Unless required by applicable law or agreed to in writing, software
    distributed under the License is distributed on an "AS IS" BASIS,
    WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
    See the License for the specific language governing permissions and
    limitations under the License.
*/
var Ge=Object.defineProperty;var oi=Object.getOwnPropertyDescriptor;var p=(o,t,e)=>()=>{if(e)throw e[0];try{return o&&(t=o(o=0)),t}catch(i){throw e=[i],i}};var ni=(o,t)=>{for(var e in t)Ge(o,e,{get:t[e],enumerable:!0})};var g=(o,t,e,i)=>{for(var r=i>1?void 0:i?oi(t,e):t,n=o.length-1,s;n>=0;n--)(s=o[n])&&(r=(i?s(t,e,r):s(r))||r);return i&&r&&Ge(t,e,r),r};var re,oe,Te,Ye,Y,Ke,M,Ze,Ne,He=p(()=>{re=globalThis,oe=re.ShadowRoot&&(re.ShadyCSS===void 0||re.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Te=Symbol(),Ye=new WeakMap,Y=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==Te)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(oe&&t===void 0){let i=e!==void 0&&e.length===1;i&&(t=Ye.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&Ye.set(e,t))}return t}toString(){return this.cssText}},Ke=o=>new Y(typeof o=="string"?o:o+"",void 0,Te),M=(o,...t)=>{let e=o.length===1?o[0]:t.reduce((i,r,n)=>i+(s=>{if(s._$cssResult$===!0)return s.cssText;if(typeof s=="number")return s;throw Error("Value passed to 'css' function must be a 'css' function result: "+s+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(r)+o[n+1],o[0]);return new Y(e,o,Te)},Ze=(o,t)=>{if(oe)o.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let i=document.createElement("style"),r=re.litNonce;r!==void 0&&i.setAttribute("nonce",r),i.textContent=e.cssText,o.appendChild(i)}},Ne=oe?o=>o:o=>o instanceof CSSStyleSheet?(t=>{let e="";for(let i of t.cssRules)e+=i.cssText;return Ke(e)})(o):o});var si,ai,li,ci,di,hi,ne,Je,ui,pi,K,Z,se,Xe,E,J=p(()=>{He();He();({is:si,defineProperty:ai,getOwnPropertyDescriptor:li,getOwnPropertyNames:ci,getOwnPropertySymbols:di,getPrototypeOf:hi}=Object),ne=globalThis,Je=ne.trustedTypes,ui=Je?Je.emptyScript:"",pi=ne.reactiveElementPolyfillSupport,K=(o,t)=>o,Z={toAttribute(o,t){switch(t){case Boolean:o=o?ui:null;break;case Object:case Array:o=o==null?o:JSON.stringify(o)}return o},fromAttribute(o,t){let e=o;switch(t){case Boolean:e=o!==null;break;case Number:e=o===null?null:Number(o);break;case Object:case Array:try{e=JSON.parse(o)}catch{e=null}}return e}},se=(o,t)=>!si(o,t),Xe={attribute:!0,type:String,converter:Z,reflect:!1,useDefault:!1,hasChanged:se};Symbol.metadata??=Symbol("metadata"),ne.litPropertyMetadata??=new WeakMap;E=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=Xe){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let i=Symbol(),r=this.getPropertyDescriptor(t,i,e);r!==void 0&&ai(this.prototype,t,r)}}static getPropertyDescriptor(t,e,i){let{get:r,set:n}=li(this.prototype,t)??{get(){return this[e]},set(s){this[e]=s}};return{get:r,set(s){let a=r?.call(this);n?.call(this,s),this.requestUpdate(t,a,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??Xe}static _$Ei(){if(this.hasOwnProperty(K("elementProperties")))return;let t=hi(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(K("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(K("properties"))){let e=this.properties,i=[...ci(e),...di(e)];for(let r of i)this.createProperty(r,e[r])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[i,r]of e)this.elementProperties.set(i,r)}this._$Eh=new Map;for(let[e,i]of this.elementProperties){let r=this._$Eu(e,i);r!==void 0&&this._$Eh.set(r,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let i=new Set(t.flat(1/0).reverse());for(let r of i)e.unshift(Ne(r))}else t!==void 0&&e.push(Ne(t));return e}static _$Eu(t,e){let i=e.attribute;return i===!1?void 0:typeof i=="string"?i:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Ze(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){let i=this.constructor.elementProperties.get(t),r=this.constructor._$Eu(t,i);if(r!==void 0&&i.reflect===!0){let n=(i.converter?.toAttribute!==void 0?i.converter:Z).toAttribute(e,i.type);this._$Em=t,n==null?this.removeAttribute(r):this.setAttribute(r,n),this._$Em=null}}_$AK(t,e){let i=this.constructor,r=i._$Eh.get(t);if(r!==void 0&&this._$Em!==r){let n=i.getPropertyOptions(r),s=typeof n.converter=="function"?{fromAttribute:n.converter}:n.converter?.fromAttribute!==void 0?n.converter:Z;this._$Em=r;let a=s.fromAttribute(e,n.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(t,e,i,r=!1,n){if(t!==void 0){let s=this.constructor;if(r===!1&&(n=this[t]),i??=s.getPropertyOptions(t),!((i.hasChanged??se)(n,e)||i.useDefault&&i.reflect&&n===this._$Ej?.get(t)&&!this.hasAttribute(s._$Eu(t,i))))return;this.C(t,e,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:r,wrapped:n},s){i&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,s??e??this[t]),n!==!0||s!==void 0)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),r===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[r,n]of this._$Ep)this[r]=n;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[r,n]of i){let{wrapped:s}=n,a=this[r];s!==!0||this._$AL.has(r)||a===void 0||this.C(r,void 0,n,a)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(e)):this._$EM()}catch(i){throw t=!1,this._$EM(),i}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};E.elementStyles=[],E.shadowRootOptions={mode:"open"},E[K("elementProperties")]=new Map,E[K("finalized")]=new Map,pi?.({ReactiveElement:E}),(ne.reactiveElementVersions??=[]).push("2.1.2")});function ct(o,t){if(!Re(o)||!o.hasOwnProperty("raw"))throw Error("invalid template strings array");return et!==void 0?et.createHTML(t):t}function R(o,t,e=o,i){if(t===C)return t;let r=i!==void 0?e._$Co?.[i]:e._$Cl,n=ee(t)?void 0:t._$litDirective$;return r?.constructor!==n&&(r?._$AO?.(!1),n===void 0?r=void 0:(r=new n(o),r._$AT(o,e,i)),i!==void 0?(e._$Co??=[])[i]=r:e._$Cl=r),r!==void 0&&(t=R(o,r._$AS(o,t.values),r,i)),t}var Le,Qe,ae,et,Oe,x,Pe,mi,P,Q,ee,Re,st,Me,X,tt,it,L,rt,ot,at,Ie,v,lt,Ii,C,h,nt,O,dt,te,le,U,I,ce,de,he,ue,ht,fi,ut,F=p(()=>{Le=globalThis,Qe=o=>o,ae=Le.trustedTypes,et=ae?ae.createPolicy("lit-html",{createHTML:o=>o}):void 0,Oe="$lit$",x=`lit$${Math.random().toFixed(9).slice(2)}$`,Pe="?"+x,mi=`<${Pe}>`,P=document,Q=()=>P.createComment(""),ee=o=>o===null||typeof o!="object"&&typeof o!="function",Re=Array.isArray,st=o=>Re(o)||typeof o?.[Symbol.iterator]=="function",Me=`[ 	
\f\r]`,X=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,tt=/-->/g,it=/>/g,L=RegExp(`>|${Me}(?:([^\\s"'>=/]+)(${Me}*=${Me}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),rt=/'/g,ot=/"/g,at=/^(?:script|style|textarea|title)$/i,Ie=o=>(t,...e)=>({_$litType$:o,strings:t,values:e}),v=Ie(1),lt=Ie(2),Ii=Ie(3),C=Symbol.for("lit-noChange"),h=Symbol.for("lit-nothing"),nt=new WeakMap,O=P.createTreeWalker(P,129);dt=(o,t)=>{let e=o.length-1,i=[],r,n=t===2?"<svg>":t===3?"<math>":"",s=X;for(let a=0;a<e;a++){let l=o[a],d,f,c=-1,m=0;for(;m<l.length&&(s.lastIndex=m,f=s.exec(l),f!==null);)m=s.lastIndex,s===X?f[1]==="!--"?s=tt:f[1]!==void 0?s=it:f[2]!==void 0?(at.test(f[2])&&(r=RegExp("</"+f[2],"g")),s=L):f[3]!==void 0&&(s=L):s===L?f[0]===">"?(s=r??X,c=-1):f[1]===void 0?c=-2:(c=s.lastIndex-f[2].length,d=f[1],s=f[3]===void 0?L:f[3]==='"'?ot:rt):s===ot||s===rt?s=L:s===tt||s===it?s=X:(s=L,r=void 0);let u=s===L&&o[a+1].startsWith("/>")?" ":"";n+=s===X?l+mi:c>=0?(i.push(d),l.slice(0,c)+Oe+l.slice(c)+x+u):l+x+(c===-2?a:u)}return[ct(o,n+(o[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),i]},te=class o{constructor({strings:t,_$litType$:e},i){let r;this.parts=[];let n=0,s=0,a=t.length-1,l=this.parts,[d,f]=dt(t,e);if(this.el=o.createElement(d,i),O.currentNode=this.el.content,e===2||e===3){let c=this.el.content.firstChild;c.replaceWith(...c.childNodes)}for(;(r=O.nextNode())!==null&&l.length<a;){if(r.nodeType===1){if(r.hasAttributes())for(let c of r.getAttributeNames())if(c.endsWith(Oe)){let m=f[s++],u=r.getAttribute(c).split(x),_=/([.?@])?(.*)/.exec(m);l.push({type:1,index:n,name:_[2],strings:u,ctor:_[1]==="."?ce:_[1]==="?"?de:_[1]==="@"?he:I}),r.removeAttribute(c)}else c.startsWith(x)&&(l.push({type:6,index:n}),r.removeAttribute(c));if(at.test(r.tagName)){let c=r.textContent.split(x),m=c.length-1;if(m>0){r.textContent=ae?ae.emptyScript:"";for(let u=0;u<m;u++)r.append(c[u],Q()),O.nextNode(),l.push({type:2,index:++n});r.append(c[m],Q())}}}else if(r.nodeType===8)if(r.data===Pe)l.push({type:2,index:n});else{let c=-1;for(;(c=r.data.indexOf(x,c+1))!==-1;)l.push({type:7,index:n}),c+=x.length-1}n++}}static createElement(t,e){let i=P.createElement("template");return i.innerHTML=t,i}};le=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:i}=this._$AD,r=(t?.creationScope??P).importNode(e,!0);O.currentNode=r;let n=O.nextNode(),s=0,a=0,l=i[0];for(;l!==void 0;){if(s===l.index){let d;l.type===2?d=new U(n,n.nextSibling,this,t):l.type===1?d=new l.ctor(n,l.name,l.strings,this,t):l.type===6&&(d=new ue(n,this,t)),this._$AV.push(d),l=i[++a]}s!==l?.index&&(n=O.nextNode(),s++)}return O.currentNode=P,r}p(t){let e=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}},U=class o{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,i,r){this.type=2,this._$AH=h,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=R(this,t,e),ee(t)?t===h||t==null||t===""?(this._$AH!==h&&this._$AR(),this._$AH=h):t!==this._$AH&&t!==C&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):st(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==h&&ee(this._$AH)?this._$AA.nextSibling.data=t:this.T(P.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:i}=t,r=typeof i=="number"?this._$AC(t):(i.el===void 0&&(i.el=te.createElement(ct(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===r)this._$AH.p(e);else{let n=new le(r,this),s=n.u(this.options);n.p(e),this.T(s),this._$AH=n}}_$AC(t){let e=nt.get(t.strings);return e===void 0&&nt.set(t.strings,e=new te(t)),e}k(t){Re(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,i,r=0;for(let n of t)r===e.length?e.push(i=new o(this.O(Q()),this.O(Q()),this,this.options)):i=e[r],i._$AI(n),r++;r<e.length&&(this._$AR(i&&i._$AB.nextSibling,r),e.length=r)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let i=Qe(t).nextSibling;Qe(t).remove(),t=i}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},I=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,r,n){this.type=1,this._$AH=h,this._$AN=void 0,this.element=t,this.name=e,this._$AM=r,this.options=n,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=h}_$AI(t,e=this,i,r){let n=this.strings,s=!1;if(n===void 0)t=R(this,t,e,0),s=!ee(t)||t!==this._$AH&&t!==C,s&&(this._$AH=t);else{let a=t,l,d;for(t=n[0],l=0;l<n.length-1;l++)d=R(this,a[i+l],e,l),d===C&&(d=this._$AH[l]),s||=!ee(d)||d!==this._$AH[l],d===h?t=h:t!==h&&(t+=(d??"")+n[l+1]),this._$AH[l]=d}s&&!r&&this.j(t)}j(t){t===h?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},ce=class extends I{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===h?void 0:t}},de=class extends I{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==h)}},he=class extends I{constructor(t,e,i,r,n){super(t,e,i,r,n),this.type=5}_$AI(t,e=this){if((t=R(this,t,e,0)??h)===C)return;let i=this._$AH,r=t===h&&i!==h||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,n=t!==h&&(i===h||r);r&&this.element.removeEventListener(this.name,this,i),n&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},ue=class{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){R(this,t)}},ht={M:Oe,P:x,A:Pe,C:1,L:dt,R:le,D:st,V:R,I:U,H:I,N:de,U:he,B:ce,F:ue},fi=Le.litHtmlPolyfillSupport;fi?.(te,U),(Le.litHtmlVersions??=[]).push("3.3.3");ut=(o,t,e)=>{let i=e?.renderBefore??t,r=i._$litPart$;if(r===void 0){let n=e?.renderBefore??null;i._$litPart$=r=new U(t.insertBefore(Q(),n),n,void 0,e??{})}return r._$AI(o),r}});var De,y,gi,pt=p(()=>{J();J();F();F();De=globalThis,y=class extends E{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=ut(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return C}};y._$litElement$=!0,y.finalized=!0,De.litElementHydrateSupport?.({LitElement:y});gi=De.litElementPolyfillSupport;gi?.({LitElement:y});(De.litElementVersions??=[]).push("4.2.2")});var mt=p(()=>{});var pe=p(()=>{J();F();pt();mt()});var V,ft=p(()=>{V=o=>(t,e)=>{e!==void 0?e.addInitializer(()=>{customElements.define(o,t)}):customElements.define(o,t)}});function $(o){return(t,e)=>typeof e=="object"?vi(o,t,e):((i,r,n)=>{let s=r.hasOwnProperty(n);return r.constructor.createProperty(n,i),s?Object.getOwnPropertyDescriptor(r,n):void 0})(o,t,e)}var _i,vi,ke=p(()=>{J();_i={attribute:!0,type:String,converter:Z,reflect:!1,hasChanged:se},vi=(o=_i,t,e)=>{let{kind:i,metadata:r}=e,n=globalThis.litPropertyMetadata.get(r);if(n===void 0&&globalThis.litPropertyMetadata.set(r,n=new Map),i==="setter"&&((o=Object.create(o)).wrapped=!0),n.set(e.name,o),i==="accessor"){let{name:s}=e;return{set(a){let l=t.get.call(this);t.set.call(this,a),this.requestUpdate(s,l,o,!0,a)},init(a){return a!==void 0&&this.C(s,void 0,o,a),a}}}if(i==="setter"){let{name:s}=e;return function(a){let l=this[s];t.call(this,a),this.requestUpdate(s,l,o,!0,a)}}throw Error("Unsupported decorator location: "+i)}});function A(o){return $({...o,state:!0,attribute:!1})}var gt=p(()=>{ke();});var _t=p(()=>{});var j=p(()=>{});var vt=p(()=>{j();});var yt=p(()=>{j();});var bt=p(()=>{j();});var $t=p(()=>{j();});var At=p(()=>{j();});var fe=p(()=>{ft();ke();gt();_t();vt();yt();bt();$t();At()});var Pt,Rt,D,ve,It,ye,be,W=p(()=>{"use strict";Pt="Energy Overview",Rt="energy-overview",D=`${Rt}-card`,ve=`${D}-editor`,It=`${Rt}-entity-editor`,ye="mdi:transmission-tower",be="mdi:home-lightning-bolt"});var Dt=p(()=>{"use strict"});var $i,Ue,Ai,Fe,kt,Ut=p(()=>{"use strict";Dt();$i=(o,t=2)=>Math.round(o*10**t)/10**t,Ue=(o,t)=>{let e={maximumFractionDigits:2,...t},i=Number(o);if(!(t?.minimumFractionDigits!==void 0||t?.maximumFractionDigits!==void 0)&&i!==0&&Math.abs(i)<1e-20)return{notation:"scientific",maximumSignificantDigits:17,...t};if(typeof o!="string")return e;if(!t||t.minimumFractionDigits===void 0&&t.maximumFractionDigits===void 0){let n=/^[+-]?\d*(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(o.trim()),s=Math.max(0,(n?.[1]?.length??0)-Number(n?.[2]??0));if(s>20&&Number(i.toFixed(20))!==i)return{notation:"scientific",maximumSignificantDigits:17,...t};let a=Math.min(20,s);e.minimumFractionDigits=a,e.maximumFractionDigits=a}return e},Ai=o=>{switch(o.number_format){case"comma_decimal":return["en-US","en"];case"decimal_comma":return["de","es","it"];case"space_comma":return["fr","sv","cs"];case"quote_decimal":return["de-CH"];case"system":return;default:return o.language}},Fe=(o,t,e)=>{let i=t?Ai(t):void 0;if(t?.number_format!=="none"&&!Number.isNaN(Number(o))&&Intl)try{return new Intl.NumberFormat(i,Ue(o,e)).format(Number(o))}catch(r){return console.error(r),new Intl.NumberFormat(void 0,Ue(o,e)).format(Number(o))}return!Number.isNaN(Number(o))&&o!==""&&t?.number_format==="none"&&Intl?new Intl.NumberFormat("en-US",Ue(o,{...e,useGrouping:!1})).format(Number(o)):typeof o=="string"?o:`${$i(o,e?.maximumFractionDigits).toString()}${e?.style==="currency"?` ${e.currency}`:""}`},kt=(o,t)=>{let e=t?.display_precision;if(typeof e=="number"&&Number.isInteger(e)&&e>=0&&e<=20)return{maximumFractionDigits:e,minimumFractionDigits:e};if(Number.isInteger(Number(o.attributes?.step))&&Number.isInteger(Number(o.state)))return{maximumFractionDigits:0}}});function Ae(o,t,e){return Math.max(t,Math.min(o,e))}function we(o){return o.replace(/(^\w)|(\s+\w)/g,t=>t.toUpperCase())}function z(o,t,e){o.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}async function Ei(){if(!window.loadCardHelpers)throw new Error("Home Assistant card helpers are unavailable.");let e=(await window.loadCardHelpers()).createCardElement({type:"button"}).constructor;if(!e.getConfigElement)throw new Error("Home Assistant button editor is unavailable.");if(await e.getConfigElement(),!customElements.get("ha-form"))throw new Error("Home Assistant form did not load.")}async function xi(){let o,t=new Promise((e,i)=>{o=setTimeout(()=>i(new Error("Home Assistant form loading timed out.")),wi)});try{await Promise.race([Ei(),t])}finally{clearTimeout(o)}}async function Ft(){if(customElements.get("ha-form"))return;$e??=xi();let o=$e;try{await o}catch(t){throw $e===o&&($e=void 0),t}}var wi,$e,ie=p(()=>{"use strict";wi=15e3});function B(o,t,e,i=!1){if(!t)return i?{display:"Not configured",unit:"",value:void 0}:void 0;let r=o.states[t];if(!r)return{display:"Not found",unit:"",value:void 0};let n=r.state.trim()===""?void 0:Number(r.state),s=n!==void 0&&Number.isFinite(n)?n:void 0,a=kt(r,o.entities?.[t]);if(s===void 0){let l=`state.default.${r.state}`,d=o.localize(l);return{value:s,unit:"",display:d&&d!==l?d:r.state||"Unknown"}}return{value:s,unit:r.attributes.unit_of_measurement??e,display:Fe(r.state,o.locale,a),precision:a?.maximumFractionDigits}}function Ve(o,t){return typeof o=="number"&&Number.isFinite(o)&&o>0?o:t}function k(o){let e={mW:.001,kW:1e3,MW:1e6,"BTU/h":.29307107}[o.unit]??1;return o.value===void 0?void 0:o.value*e}function Vt(o,t){let e=k(o);if(e===void 0||!Number.isFinite(e)||e===0)return{duration:void 0,inverted:!1};let i=Ae(Ve(t?.min_duration,1),.001,86400),r=Math.max(i,Ae(Ve(t?.max_duration,10),.001,86400)),n=Ve(t?.power,1e3),s=Math.min(Math.abs(e)/n,1);return{duration:Ae(r-(r-i)*s,i,r),inverted:t?.inverted===!0!=e<0}}function jt(o,t){let e=o.value;if(e===void 0||o.unit==="%"||Math.abs(e)>1)return o.display;let i=Math.max(0,(o.precision??0)-2);return Fe(e*100,t.locale,{maximumFractionDigits:i,minimumFractionDigits:i})}var Ee=p(()=>{"use strict";W();Ut();ie()});function je(o){return Si.has(o)||Ti.has(o)?`--${o}-color`:o}function Wt(o){let t=je(o);return t!==o?`var(${t})`:o}var Si,Ti,zt=p(()=>{"use strict";Si=new Set(["primary","accent","red","pink","purple","deep-purple","indigo","blue","light-blue","cyan","teal","green","light-green","lime","yellow","amber","orange","deep-orange","brown","light-grey","grey","dark-grey","blue-grey","black","white"]),Ti=new Set(["primary-text","secondary-text","disabled"])});function Gt(o=window.loadCardHelpers){if(typeof o!="function")return Promise.resolve(S);let t=qe.get(o);if(t)return t;let e,i=new Promise((n,s)=>{e=setTimeout(()=>s(new Error("Color helpers timed out.")),Ni)}),r=Promise.race([Promise.resolve().then(()=>o.call(window)),i]).then(n=>{let s=n?.computeCssColor,a=n?.computeCssVariableName;return typeof s=="function"&&typeof a=="function"?{computeCssColor:s.bind(n),computeCssVariableName:a.bind(n)}:S}).catch(()=>(qe.delete(o),S)).finally(()=>clearTimeout(e));return qe.set(o,r),r}function Bt(o,t=S){if(typeof o!="string"||!o.trim())return;let e=o.trim();if(t.computeCssColor(e)!==e){let r=CSS.supports("color",e)?e:xe;return`var(${t.computeCssVariableName(e)}, ${r})`}return CSS.supports("color",o)?o:void 0}function Yt(o,t,e=S){let i=Bt(t.color,e)??xe,r=k(o);if(r===void 0||!Number.isFinite(r)||!Array.isArray(t.color_thresholds))return i;let n=-1;for(let s of t.color_thresholds){if(!s||typeof s.value!="number"||!Number.isFinite(s.value)||s.value<0||typeof s.color!="string")continue;let a=Bt(s.color,e);a&&s.value<=Math.abs(r)&&s.value>=n&&(n=s.value,i=a)}return i}var xe,S,Ni,qe,We=p(()=>{"use strict";Ee();zt();xe="var(--energy-grid-consumption-color, var(--primary-color, #03a9f4))",S=Object.freeze({computeCssColor:Wt,computeCssVariableName:je}),Ni=15e3,qe=new WeakMap});function Kt(o,t,e=!1){if(e)return Hi;let i=r=>{let n=Object.entries(o.states).filter(([a,l])=>!l||!G.includes(a.split(".")[0])?!1:l.attributes.device_class===r).map(([a])=>a),s=t[r];return s&&!n.includes(s)&&n.push(s),{name:r,...r==="power"?{required:!0}:{},selector:{entity:{include_entities:n}}}};return[i("power"),{type:"grid",name:"",schema:["voltage","current","frequency","power_factor"].map(r=>i(r))}]}var G,Ce,Hi,Zt,Jt,Xt,Qt,ei,ze=p(()=>{"use strict";W();G=["sensor","input_number"],Ce=[{type:"grid",name:"",schema:[{name:"power",label:"Animation Max Power",selector:{number:{mode:"box",unit_of_measurement:"W"}}},{name:"min_duration",label:"Animation Min Duration",selector:{number:{mode:"box",unit_of_measurement:"s"}}},{name:"max_duration",label:"Animation Max Duration",selector:{number:{mode:"box",unit_of_measurement:"s"}}}]},{name:"inverted",label:"Animation Direction Inverted",selector:{boolean:{}}}],Hi=[{name:"power",required:!0,selector:{entity:{filter:{domain:G}}}},{type:"grid",name:"",schema:[{name:"voltage",selector:{entity:{filter:{domain:G}}}},{name:"current",selector:{entity:{filter:{domain:G}}}},{name:"frequency",selector:{entity:{filter:{domain:G}}}},{name:"power_factor",selector:{entity:{filter:{domain:G}}}}]}];Zt=[{name:"name",selector:{text:{}}},{name:"pinned",label:"Pin row above sorted entities",selector:{boolean:{}}},{name:"hide_below",label:"Hide below power (W)",selector:{number:{mode:"box",min:0,unit_of_measurement:"W"}}},{name:"hide_below_signed",label:"Use signed power for visibility (otherwise absolute)",selector:{boolean:{}}},{type:"grid",name:"",schema:[{name:"icon_leading",label:"Leading Icon",selector:{icon:{placeholder:ye}}},{name:"icon_trailing",selector:{icon:{placeholder:be}}}]},{type:"grid",name:"",schema:[{name:"label_leading",selector:{text:{}}},{name:"label_trailing",selector:{text:{}}}]},{name:"color",selector:{ui_color:{}}}],Jt=[{name:"color",label:"Color",selector:{ui_color:{}}}],Xt=[{name:"title",label:"Title",selector:{text:{}}}],Qt=[{name:"action",selector:{select:{mode:"dropdown",options:[{value:"none",label:"No action"},{value:"more-info",label:"More information"},{value:"navigate",label:"Navigate"}]}}},{name:"entity",label:"More-info entity (defaults to power sensor)",selector:{entity:{}}},{name:"navigation_path",label:"Navigation path",selector:{text:{}}}],ei=[{name:"order_by",label:"Order entities by",selector:{select:{mode:"dropdown",options:[{value:"",label:"None"},{value:"power",label:"Power"},{value:"voltage",label:"Voltage"},{value:"current",label:"Current"},{value:"frequency",label:"Frequency"},{value:"power_factor",label:"Power Factor"}]}}}]});var T,ti=p(()=>{"use strict";pe();fe();ie();W();ze();We();T=class extends y{constructor(){super(...arguments);this._showAll=!1;this._computeLabel=e=>{if(e.label)return e.label;let i=`${we(e.name.replaceAll("_"," "))}`;return e.selector?.entity&&(i+=` ${this.hass.localize("ui.panel.lovelace.editor.card.generic.entity")}`),i}}_publish(e){this.config=e,z(this,"config-changed",{config:e})}_valueChanged(e){if(e.stopPropagation(),!this.config)return;let i={...this.config,...e.detail.value};(i.color===void 0||i.color==="")&&delete i.color,this._publish(i)}_animationChanged(e){e.stopPropagation(),this.config&&this._publish({...this.config,animation:e.detail.value})}_tapActionChanged(e){e.stopPropagation(),this.config&&this._publish({...this.config,tap_action:e.detail.value})}_thresholds(){return Array.isArray(this.config?.color_thresholds)?this.config.color_thresholds:[]}_changeThreshold(e,i,r){if(!this.config)return;let n=[...this._thresholds()];n[e]={...n[e],[i]:r},this._publish({...this.config,color_thresholds:n})}_thresholdColorChanged(e,i){i.stopPropagation(),this._changeThreshold(e,"color",i.detail.value.color??"")}_addThreshold(){this.config&&this._publish({...this.config,color_thresholds:[...this._thresholds(),{value:0,color:this.config.color||xe}]})}_removeThreshold(e){this.config&&this._publish({...this.config,color_thresholds:this._thresholds().filter((i,r)=>r!==e)})}render(){return!this.hass||!this.config?h:v`
      <h3>Data</h3>
      <label style="display: flex; align-items: center; min-height: 44px; gap: 8px;">
        <input type="checkbox" .checked=${this._showAll} @change=${e=>{this._showAll=e.target.checked}}>
        Show all sensors and numeric helpers
      </label>
      <ha-form
        .hass="${this.hass}"
        .data="${this.config}"
        .schema="${Kt(this.hass,this.config,this._showAll)}"
        .computeLabel="${this._computeLabel}"
        @value-changed="${this._valueChanged}">
      </ha-form>
      <h3>Visuals</h3>
      <ha-form
        .hass="${this.hass}"
        .data="${this.config}"
        .schema="${Zt}"
        .computeLabel="${this._computeLabel}"
        @value-changed="${this._valueChanged}">
      </ha-form>
      <h3>Animation Overwrite</h3>
      <ha-form
        .hass="${this.hass}"
        .data="${this.config.animation??{}}"
        .schema="${Ce}"
        .computeLabel="${this._computeLabel}"
        @value-changed="${this._animationChanged}">
      </ha-form>
      <h3>Color thresholds</h3>
      <p>Minimum absolute power in watts. The highest matching threshold wins.</p>
      <p>Choose a theme color or enter a custom CSS color using the Home Assistant color selector.</p>
      ${this._thresholds().map((e,i)=>v`
        <div class="threshold">
          <label>Minimum power (W)
            <input type="number" min="0" step="any" aria-label=${`Threshold ${i+1} minimum power (W)`}
              .value=${String(e?.value??"")}
              @change=${r=>this._changeThreshold(i,"value",r.target.valueAsNumber)}>
          </label>
          <ha-form class="color-control" aria-label=${`Threshold ${i+1} color`}
            .hass=${this.hass} .data=${{color:e?.color}} .schema=${Jt}
            .computeLabel=${this._computeLabel}
            @value-changed=${r=>this._thresholdColorChanged(i,r)}></ha-form>
          <button type="button" aria-label=${`Remove threshold ${i+1}`} @click=${()=>this._removeThreshold(i)}>Remove</button>
        </div>`)}
      <button type="button" id="add-threshold" @click=${this._addThreshold}>Add color threshold</button>
      <h3>Tap action</h3>
      <ha-form .hass=${this.hass} .data=${this.config.tap_action??{action:"none"}}
        .schema=${Qt} .computeLabel=${this._computeLabel}
        @value-changed=${this._tapActionChanged}></ha-form>
    `}};T.styles=M`
    .threshold { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; margin-bottom: 8px; }
    .threshold label { flex: 1 1 120px; min-width: 0; }
    .threshold .color-control { display: block; flex: 1 1 160px; min-width: 0; }
    .threshold input { display: block; width: 100%; box-sizing: border-box; min-height: 44px; font: inherit; }
    button { min-height: 44px; font: inherit; cursor: pointer; }
    .threshold input, button { color: var(--primary-text-color); background: var(--card-background-color); border: 1px solid var(--divider-color, #888); border-radius: 4px; }
  `,g([$({attribute:!1})],T.prototype,"hass",2),g([$({attribute:!1})],T.prototype,"lovelace",2),g([$({attribute:!1})],T.prototype,"config",2),g([A()],T.prototype,"_showAll",2),T=g([V(It)],T)});var ii={};ni(ii,{EnergyOverviewCardEditor:()=>b});var b,ri=p(()=>{"use strict";pe();fe();W();ti();ze();ie();b=class extends y{constructor(){super(...arguments);this._selectedCard=0;this._ready=!1;this._loadFailed=!1;this._computeLabel=e=>e.label||we(e.name.replaceAll("_"," "))}setConfig(e){if(!Array.isArray(e?.entities))throw new Error("Entities must be a list.");this._config=e,this._selectedCard=Math.min(this._selectedCard,Math.max(0,e.entities.length-1))}connectedCallback(){super.connectedCallback(),this._loadEditor()}async _loadEditor(){this._loadFailed=!1;try{await Ft(),this._ready=!0}catch{this._ready=!1,this._loadFailed=!0}}_publish(e){this._config=e,z(this,"config-changed",{config:e})}_handleConfigChanged(e){if(e.stopPropagation(),!this._config?.entities[this._selectedCard])return;let i=[...this._config.entities];i[this._selectedCard]=e.detail.config,this._publish({...this._config,entities:i})}_addEntity(){if(!this._config)return;let e=[...this._config.entities,{power:""}];this._selectedCard=e.length-1,this._publish({...this._config,entities:e})}_deleteEntity(){if(!this._config?.entities.length)return;let e=[...this._config.entities];e.splice(this._selectedCard,1),this._selectedCard=Math.max(0,this._selectedCard-1),this._publish({...this._config,entities:e})}_moveEntity(e){if(!this._config)return;let i=this._selectedCard+e;if(i<0||i>=this._config.entities.length)return;let r=[...this._config.entities],[n]=r.splice(this._selectedCard,1);r.splice(i,0,n),this._selectedCard=i,this._publish({...this._config,entities:r})}_navigate(e){let i=this._config?.entities.length??0;if(!i)return;let r=[...this.renderRoot.querySelectorAll(".entity-select")],n=r.findIndex(s=>s===e.target);if(!(n<0)){if(e.key==="ArrowRight")n=(n+1)%i;else if(e.key==="ArrowLeft")n=(n+i-1)%i;else if(e.key==="Home")n=0;else if(e.key==="End")n=i-1;else return;e.preventDefault(),this._selectedCard=n,r[n]?.focus()}}_label(e,i){let r=this.hass?.localize(e);return r&&r!==e?r:i}_valueChanged(e){e.stopPropagation(),this._config&&this._publish({...this._config,...e.detail.value})}_animationChanged(e){e.stopPropagation(),this._config&&this._publish({...this._config,animation:e.detail.value})}render(){if(!this.hass||!this._config)return h;if(this._loadFailed)return v`<p class="error" role="alert">Unable to load the Home Assistant editor. Use YAML or retry.</p><button type="button" @click=${this._loadEditor}>${this._label("ui.panel.app.retry","Retry")}</button>`;if(!this._ready)return v`<p role="status">Loading editor…</p>`;let e=this._selectedCard,i=this._config.entities.length;return v`
      <h2>Entities</h2>
      <div class="toolbar">
        <div class="entity-list" role="group" aria-label=${this._label("ui.panel.lovelace.editor.card.entities.name","Entities")} @keydown=${this._navigate}>
          ${this._config.entities.map((r,n)=>v`
            <button type="button" class="entity-select" aria-label=${`${this._label("ui.panel.lovelace.editor.card.generic.entity","Entity")} ${n+1}`}
              aria-pressed=${n===e?"true":"false"}
              @click=${()=>{this._selectedCard=n}}>${n+1}</button>
          `)}
        </div>
        <button type="button" id="add-card" @click=${this._addEntity}>${this._label("ui.panel.lovelace.editor.entities.add","Add entity")}</button>
      </div>
      <div id="editor">
        ${i?v`
          <div class="card-options">
            <button type="button" aria-label=${this._label("ui.panel.lovelace.editor.edit_card.move_before","Move entity before")} ?disabled=${e===0} @click=${()=>this._moveEntity(-1)}>←</button>
            <button type="button" aria-label=${this._label("ui.panel.lovelace.editor.edit_card.move_after","Move entity after")} ?disabled=${e===i-1} @click=${()=>this._moveEntity(1)}>→</button>
            <button type="button" aria-label=${this._label("ui.panel.lovelace.editor.edit_card.delete","Delete entity")} @click=${this._deleteEntity}>${this._label("ui.panel.lovelace.editor.edit_card.delete","Delete entity")}</button>
          </div>
          <energy-overview-entity-editor .hass=${this.hass} .config=${this._config.entities[e]}
            .lovelace=${this.lovelace} @config-changed=${this._handleConfigChanged}></energy-overview-entity-editor>
        `:v`<p>No entities configured. Add an entity to begin.</p>`}
      </div>
      <h2>Card options</h2>
      <ha-form .hass=${this.hass} .data=${this._config} .schema=${Xt}
        .computeLabel=${this._computeLabel} @value-changed=${this._valueChanged}></ha-form>
      <ha-form .hass=${this.hass} .data=${this._config} .schema=${ei}
        .computeLabel=${this._computeLabel} @value-changed=${this._valueChanged}></ha-form>
      <h2>Animation</h2>
      <ha-form .hass=${this.hass} .data=${this._config.animation??{}} .schema=${Ce}
        .computeLabel=${this._computeLabel} @value-changed=${this._animationChanged}></ha-form>
    `}};b.styles=M`
    :host { display: block; color: var(--primary-text-color); }
    .toolbar, .entity-list, .card-options { display: flex; gap: 4px; align-items: center; }
    .entity-list { flex: 1; min-width: 0; overflow-x: auto; }
    .toolbar { margin-bottom: 8px; }
    .card-options { flex-wrap: wrap; justify-content: flex-end; margin-bottom: 12px; }
    button {
      font: inherit; color: var(--primary-text-color); background: var(--card-background-color, transparent);
      border: 1px solid var(--divider-color, #888); border-radius: 6px;
      min-width: 44px; min-height: 44px; padding: 8px; cursor: pointer;
    }
    button[aria-pressed="true"] { border: 2px solid var(--primary-color, #03a9f4); font-weight: bold; }
    button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
    button:disabled { opacity: 0.45; cursor: default; }
    #editor { border: 1px solid var(--divider-color, #888); border-radius: 6px; padding: 12px; }
    .error { color: var(--error-color, #db4437); }
  `,g([$({attribute:!1})],b.prototype,"hass",2),g([$({attribute:!1})],b.prototype,"lovelace",2),g([A()],b.prototype,"_config",2),g([A()],b.prototype,"_selectedCard",2),g([A()],b.prototype,"_ready",2),g([A()],b.prototype,"_loadFailed",2),b=g([V(ve)],b)});pe();fe();F();var wt={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Et=o=>(...t)=>({_$litDirective$:o,values:t}),ge=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,i){this._$Ct=t,this._$AM=e,this._$Ci=i}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};F();var{I:yi}=ht,xt=o=>o;var Ct=()=>document.createComment(""),q=(o,t,e)=>{let i=o._$AA.parentNode,r=t===void 0?o._$AB:t._$AA;if(e===void 0){let n=i.insertBefore(Ct(),r),s=i.insertBefore(Ct(),r);e=new yi(n,s,o,o.options)}else{let n=e._$AB.nextSibling,s=e._$AM,a=s!==o;if(a){let l;e._$AQ?.(o),e._$AM=o,e._$AP!==void 0&&(l=o._$AU)!==s._$AU&&e._$AP(l)}if(n!==r||a){let l=e._$AA;for(;l!==n;){let d=xt(l).nextSibling;xt(i).insertBefore(l,r),l=d}}}return e},N=(o,t,e=o)=>(o._$AI(t,e),o),bi={},St=(o,t=bi)=>o._$AH=t,Tt=o=>o._$AH,_e=o=>{o._$AR(),o._$AA.remove()};var Nt=(o,t,e)=>{let i=new Map;for(let r=t;r<=e;r++)i.set(o[r],r);return i},Ht=Et(class extends ge{constructor(o){if(super(o),o.type!==wt.CHILD)throw Error("repeat() can only be used in text expressions")}dt(o,t,e){let i;e===void 0?e=t:t!==void 0&&(i=t);let r=[],n=[],s=0;for(let a of o)r[s]=i?i(a,s):s,n[s]=e(a,s),s++;return{values:n,keys:r}}render(o,t,e){return this.dt(o,t,e).values}update(o,[t,e,i]){let r=Tt(o),{values:n,keys:s}=this.dt(t,e,i);if(!Array.isArray(r))return this.ut=s,n;let a=this.ut??=[],l=[],d,f,c=0,m=r.length-1,u=0,_=n.length-1;for(;c<=m&&u<=_;)if(r[c]===null)c++;else if(r[m]===null)m--;else if(a[c]===s[u])l[u]=N(r[c],n[u]),c++,u++;else if(a[m]===s[_])l[_]=N(r[m],n[_]),m--,_--;else if(a[c]===s[_])l[_]=N(r[c],n[_]),q(o,l[_+1],r[c]),c++,_--;else if(a[m]===s[u])l[u]=N(r[m],n[u]),q(o,r[c],r[m]),m--,u++;else if(d===void 0&&(d=Nt(s,u,_),f=Nt(a,c,m)),d.has(a[c]))if(d.has(a[m])){let w=f.get(s[u]),Se=w!==void 0?r[w]:null;if(Se===null){let Be=q(o,r[c]);N(Be,n[u]),l[u]=Be}else l[u]=N(Se,n[u]),q(o,r[c],Se),r[w]=null;u++}else _e(r[m]),m--;else _e(r[c]),c++;for(;u<=_;){let w=q(o,l[_+1]);N(w,n[u]),l[u++]=w}for(;c<=m;){let w=r[c++];w!==null&&_e(w)}return this.ut=s,St(o,l),C}});var Lt="3.1.0";var Ot="https://github.com/Sese-Schneider/ha-energy-overview-card";Ee();Ee();function qt(o,t){let e=t.hide_below;if(typeof e!="number"||!Number.isFinite(e)||e<0)return!0;let i=k(o);if(i===void 0||!Number.isFinite(i))return!0;let r=t.hide_below_signed===!0?i:Math.abs(i),n=2*Number.EPSILON*Math.max(Math.abs(r),e);return r>=e||e-r<=n}ie();We();W();var H=class extends y{constructor(){super(...arguments);this._colorHelpers=S;this._motionSnapshots=[]}connectedCallback(){super.connectedCallback(),this._colorLoader=void 0,this._colorHelpers=S,this.requestUpdate()}_syncColorLoader(){let e=window.loadCardHelpers,i=typeof e=="function"?e:void 0;i!==this._colorLoader&&(this._colorLoader=i,this._colorHelpers=S,i&&Gt(i).then(r=>{this._colorLoader===i&&window.loadCardHelpers===i&&(this._colorHelpers=r)}))}willUpdate(){this._syncColorLoader(),this._motionSnapshots=[];for(let e of this.renderRoot.querySelectorAll(".flow-dot")){let i=e.getAnimations()[0],r=i?.effect;if(!r)continue;let n=r.getTiming(),s=r.getComputedTiming().progress;typeof n.duration=="number"&&typeof s=="number"&&this._motionSnapshots.push({node:e,animation:i,progress:s,duration:n.duration,direction:n.direction??"normal",paused:i.playState==="paused"})}}updated(){for(let e of this._motionSnapshots){if(!e.node.isConnected)continue;let i=e.node.getAnimations()[0],r=i?.effect?.getTiming();if(!r||typeof r.duration!="number"||i===e.animation&&r.duration===e.duration&&r.direction===e.direction)continue;let n=r.direction==="reverse"?1-e.progress:e.progress;i.currentTime=Math.min(n,1-Number.EPSILON)*r.duration,e.paused&&i.pause()}this._motionSnapshots=[]}static getStubConfig(){return{type:`custom:${D}`,entities:[{power:""}]}}static async getConfigElement(){return await Promise.resolve().then(()=>(ri(),ii)),document.createElement(ve)}setConfig(e){if(!e||!Array.isArray(e.entities)||e.entities.some(i=>!i||typeof i!="object"||Array.isArray(i)))throw new Error("Entities must be a list of entity configurations.");this._config=e}getCardSize(){let e=this._config?.entities.length??0,i=this._config?.entities.filter(r=>r.name).length??0;return Math.max(1,Math.ceil((e*56+i*20+(this._config?.title?56:0))/50))}getGridOptions(){return{columns:12,min_columns:6,rows:"auto"}}render(){if(!this._config||!this.hass)return h;let e=this._config.entities.map((s,a)=>({...s,key:a,power:B(this.hass,s.power,"W",!0),current:B(this.hass,s.current,"A"),voltage:B(this.hass,s.voltage,"V"),frequency:B(this.hass,s.frequency,"Hz"),power_factor:B(this.hass,s.power_factor,""),animation:{...this._config?.animation,...s.animation}})).filter(s=>qt(s.power,s)),i=this._config.order_by,n=["power","current","voltage","frequency","power_factor"].find(s=>s===i);if(n||e.some(s=>s.pinned===!0)){let s=a=>n==="power"?k(a.power)??0:n?a[n]?.value??0:0;e.sort((a,l)=>{let d=a.pinned===!0,f=l.pinned===!0;return d!==f?d?-1:1:d?a.key-l.key:s(l)-s(a)})}return v`
      <ha-card .header=${this._config.title}>
        ${e.length?h:v`<div class="entity">${this._config.entities.length?"No entities above the visibility threshold.":"No entities configured."}</div>`}
        ${Ht(e,s=>s.key,s=>this._renderEntity(s))}
      </ha-card>
    `}_renderEntity(e){let i=Vt(e.power,e.animation),r=e.power_factor,n=r?.value===void 0?"":"%",s=`entity entity-${e.key}`,a=`--energy-line-color: ${Yt(e.power,e,this._colorHelpers)};`,l=this._actionConfig(e.key);return v`
      <div class=${s} style=${a} role=${l?"button":h}
        tabindex=${l?"0":h}
        @click=${()=>this._activate(e.key)}
        @keydown=${d=>{l&&(d.key==="Enter"||d.key===" ")&&(d.preventDefault(),d.repeat||this._activate(e.key))}}>
        ${e.name?v`<span class="primary name">${e.name}</span>`:h}
        <div class="metadata">
          ${e.current||e.voltage||e.frequency?v`
            <div class="metadata-left">
              ${this._measurement(e.voltage,"voltage")}
              ${this._measurement(e.current,"current")}
              ${this._measurement(e.frequency,"frequency")}
            </div>`:h}
          <div class="metadata-center">
            <span class="secondary power">${e.power.display}</span>&nbsp;<span class="secondary power-unit">${e.power.unit}</span>
          </div>
          ${r?v`<div class="metadata-right">
            <span class="secondary power-factor">${jt(r,this.hass)}</span>&nbsp;<span class="secondary power-factor-unit">${n}</span>
          </div>`:h}
        </div>
        <div class="main">
          <div class="primary label label-leading">${e.label_leading||""}</div>
          <div class="icon icon-leading"><ha-icon .icon=${e.icon_leading||ye}></ha-icon></div>
          <div class="line">
            <svg preserveAspectRatio="none" viewBox="0 0 100 10" aria-hidden="true">
              <path class="grid" d="M0,5 H100" vector-effect="non-scaling-stroke"></path>
              ${this._motion(i)}
            </svg>
          </div>
          <div class="icon icon-trailing"><ha-icon .icon=${e.icon_trailing||be}></ha-icon></div>
          <div class="primary label label-trailing">${e.label_trailing||""}</div>
        </div>
      </div>
    `}_actionConfig(e){let i=this._config?.entities[e],r=i?.tap_action;if(!i||!r)return;let n=r.entity||i.power;if(r.action==="more-info"&&this.hass?.states[n])return{entity:n,tap_action:r};if(r.action==="navigate"&&typeof r.navigation_path=="string"&&r.navigation_path.trim())return{entity:n,tap_action:r}}_activate(e){let i=this._actionConfig(e);i&&z(this,"hass-action",{config:i,action:"tap"})}_motion(e){if(e.duration===void 0)return h;let i=`${e.duration}s`,r=e.inverted?"reverse":"normal",n=`--flow-duration: ${i}; --flow-direction: ${r};`;return lt`<path class="flow-dot" d="M0,5 h0" vector-effect="non-scaling-stroke"
      style=${n}></path>`}_measurement(e,i){if(!e)return h;let r=`secondary ${i}`,n=`secondary ${i}-unit`;return v`<div class="measurement"><span class=${r}>${e.display}</span>&nbsp;<span class=${n}>${e.unit}</span></div>`}};H.styles=M`
    :host { display: block; min-width: 0; container-type: inline-size; }
    ha-card { display: block; overflow: hidden; }
    .primary { font-weight: bold; font-size: 14px; color: var(--primary-text-color); }
    .secondary { font-weight: bolder; font-size: 12px; color: var(--secondary-text-color); }
    .entity { max-width: 492px; padding: 8px; margin: 0 auto; min-width: 0; }
    .entity[role="button"] { cursor: pointer; }
    .entity:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px; }
    .name { display: block; overflow-wrap: anywhere; }
    .metadata { display: flex; flex-wrap: wrap; justify-content: space-evenly; align-items: center; gap: 4px 12px; margin-bottom: 2px; }
    .metadata-left { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 12px; min-width: 0; }
    .measurement, .metadata-center, .metadata-right { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; min-width: 0; }
    .main { min-height: 24px; display: flex; align-items: center; min-width: 0; }
    .label { max-width: 25%; min-width: 0; overflow-wrap: anywhere; }
    .label-leading { margin-right: 4px; }
    .label-trailing { margin-left: 4px; }
    .icon { flex: 0 0 24px; width: 24px; height: 24px; }
    .line { flex: 1 1 0; min-width: 0; height: 15px; margin: 0 8px; }
    .line svg { display: block; width: 100%; height: 15px; overflow: visible; }
    .line path { stroke-width: 1; fill: none; stroke: var(--energy-line-color); }
    .line .flow-dot { stroke-width: 6; stroke-linecap: round; animation: energy-flow var(--flow-duration) linear infinite; animation-direction: var(--flow-direction); }
    /* SVG user units track the viewBox, independent of the rendered card width. */
    @keyframes energy-flow { from { transform: translateX(0px); } to { transform: translateX(100px); } }
    @container (max-width: 360px) {
      .main { display: grid; grid-template-columns: 24px minmax(0, 1fr) 24px; gap: 4px; }
      .label { max-width: none; margin: 0; }
      .label:empty { display: none; }
      .label-leading { grid-column: 1 / 3; grid-row: 1; }
      .label-trailing { grid-column: 2 / 4; grid-row: 3; text-align: right; }
      .icon-leading { grid-column: 1; grid-row: 2; }
      .line { grid-column: 2; grid-row: 2; margin: 0; }
      .icon-trailing { grid-column: 3; grid-row: 2; }
    }
    @media (prefers-reduced-motion: reduce) { .line .flow-dot { display: none; animation: none; } }
  `,g([$({attribute:!1})],H.prototype,"hass",2),g([A()],H.prototype,"_config",2),g([A()],H.prototype,"_colorHelpers",2),H=g([V(D)],H);window.customCards??=[];window.customCards.some(o=>o.type===D)||window.customCards.push({type:D,name:Pt,preview:!0,documentationURL:Ot,description:"Live power and electrical measurements with animated flow."});console.info(`${D} (${Lt}) is installed`);export{H as EnergyOverviewCard};
/*! Bundled license information:

@lit/reactive-element/css-tag.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/reactive-element.js:
lit-html/lit-html.js:
lit-element/lit-element.js:
@lit/reactive-element/decorators/custom-element.js:
@lit/reactive-element/decorators/property.js:
@lit/reactive-element/decorators/state.js:
@lit/reactive-element/decorators/event-options.js:
@lit/reactive-element/decorators/base.js:
@lit/reactive-element/decorators/query.js:
@lit/reactive-element/decorators/query-all.js:
@lit/reactive-element/decorators/query-async.js:
@lit/reactive-element/decorators/query-assigned-nodes.js:
lit-html/directive.js:
lit-html/directives/repeat.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/is-server.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/decorators/query-assigned-elements.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/directive-helpers.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
