'use strict';

// Rigs are drawn in creature space. Behaviour supplies facing, stride and task phase.
DB.wildlife = (() => {
  const {sin,cos,PI}=Math, tau=2*PI;
  const ink='#091322', gold='#ffdc91', pearl='#fff6cf';
  let c, t, a;
  function dot(x,y,w,h,color,angle=0,edge=null,lw=1) {
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);
    if(color){c.fillStyle=color;c.fill();}
    if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.stroke();}
  }
  function path(points,color,width=1,fill=null) {
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(color){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  function curl(x,y,u,v,r,s,endX,endY,color,width) {
    c.beginPath();c.moveTo(x,y);c.bezierCurveTo(u,v,r,s,endX,endY);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function petal(x,y,len,width,angle,base,tip,vein) {
    c.save();c.translate(x,y);c.rotate(angle);
    const g=c.createLinearGradient(0,0,0,-len);g.addColorStop(0,base);g.addColorStop(1,tip);
    c.fillStyle=g;c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-width,-len*.3,-width*.8,-len*.71,width*.16,-len);
    c.bezierCurveTo(width*.4,-len*.81,width,-len*.27,0,0);c.fill();
    if(vein) curl(0,0,1,-len*.25,-2,-len*.6,width*.12,-len*.93,vein,.7);
    c.restore();
  }
  function socket(x,y,r,col) {
    dot(x,y,r,r,ink,0,col,.8);dot(x,y,r*.57,r*.57,col);
    dot(x-r*.2,y-r*.22,r*.19,r*.21,pearl);
  }
  function halo(x,y,r,col) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col+'8c');g.addColorStop(1,col+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function moth() {
    const feeding=a.task==='sip';
    const wing=feeding?.5+.15*sin(t*5):.76+.36*sin(t*(a.alarm>0?28:15));
    c.rotate(.19*sin(t*3));halo(0,0,37,'#ffb43d');
    for(const side of [-1,1]) {
      c.save();c.scale(side*wing,1);
      petal(0,3,19,9,2.04,'#a1372a','#ffbd60',gold);
      petal(0,1,31,13,.9,'#b24428','#fff7bb',pearl);
      dot(15,-13,4,3,'#a8492f',-.7,gold);
      dot(15,-13,1.7,1.2,pearl);
      curl(1,-6,2,-11,7,-17,10,-14,ink,1);
      dot(10,-14,1,1,gold);
      c.restore();
    }
    dot(0,1,3.3,9,'#431e22',0,gold);
    for(let k=0;k<3;k++)dot(0,1+k*3,2,.7,gold);
    if(feeding)curl(1,6,8,9,4,19,1,18,gold,1);
    for(let k=0;k<5;k++) dot(sin(t+k*4)*11,8+(k*7+t*15)%26,.8,.9,'#ffdc91ad');
  }
  function legs(y,spread,shade,fast) {
    for(let j=-2;j<=2;j++) {
      const beat=a.stride*fast+j*2.6;
      const kneeX=j*spread+sin(beat)*3, foot=j*spread*1.42+cos(beat)*5;
      const limb=[j*5,y,kneeX,y+3,foot,19-Math.max(0,sin(beat))*5];
      path(limb,ink,5);path(limb,shade,2.7);dot(kneeX,y+3,2.2,1.6,gold);
    }
  }
  function grazer() {
    const nibble = a.task==='feed' ? 7+sin(t*8)*3 : -2;
    legs(6,7,'#3d7978',.7);
    c.translate(0,sin(t*3));
    dot(-3,1,23,15,'#112d38',0,'#69b995',1.4);
    for(let i=-3;i<=3;i++) {
      const bend=i*.37+.1*sin(t*3+i);
      petal(-6+i*4,3,18+11*cos(i*.52),10,bend,'#215047','#91dfad','#dbf396');
      dot(-6+i*4,3,4,4,'#236263',0,'#6ab797');
    }
    c.translate(16,nibble);
    curl(-7,-nibble,2,5,4,-8,9,1,'#366b63',8);
    dot(5,0,12,9,'#538875',0,'#acd7a2');
    petal(1,-4,14,6,-.85,'#39705b','#d9e799');
    dot(7,-1,4,Math.max(.5,3+sin(t*2)),ink);
    dot(8,-2,1.4,1.4,pearl);
    dot(14,4,4,2.5,'#cad293');
    if(a.task==='feed')petal(16,6,9,4,1.2+sin(t*8)*.7,'#409876','#bfd672');
  }
  function crawler() {
    const dig = a.task==='dig', lean=dig ? 4+sin(t*11)*3 : 0;
    legs(4,8,'#bd5431',1);
    c.translate(0,1.4*sin(t*4)+lean*.43);
    dot(-2,0,25,14,'#401b25',0,'#f6a355');
    for(let i=-3;i<=2;i++) {
      const y=-6-4*cos(i*.79),x=i*6;
      petal(x,y+4,15+2*cos(i),5,-.9+(a.wind>0?.57:0),'#81343a','#fc9d58');
      dot(x,y+6,6,11,i%2?'#a0402c':'#802835',-.27,'#e17c43',1.4);
      dot(x-1,y,2.6,1.2,'#ffcf76',-.35);
      dot(x,y+11,1.3,1.3,gold);
    }
    c.translate(18,lean);
    const open=a.wind>0 ? 1:dig?.32+.3*sin(t*11):.12;
    curl(0,-3,3,-20,20,-19,19,-25+sin(t*6)*4,'#f2a765',1.25);
    dot(19,-25+sin(t*6)*4,1.7,1.8,pearl);
    for(const s of [-1,1]) {
      const y=5+s*(6+open*6);
      path([5,4,14,y,22,y-s*4,16,y+s*4,6,8],ink,1.3,'#ffac56');
    }
    dot(0,0,11,10,'#a94328',0,'#ffbc65');
    dot(3,-1,8,5,ink,.15);
    dot(6,0,2,a.wind>0?4:2,gold);
    if(dig) for(let j=0;j<4;j++)dot(17-j*4,9-6*sin(t*11+j),1.3,1.2,'#cb8e56');
  }
  function tainted() {
    const weak=a.exposed>0, col=weak?'#ffcb80':'#fc7fbc';
    legs(2,8,'#723459',.81);
    for(let k=-2;k<=2;k++) {
      const x=k*7, reach=weak?9:24+6*cos(k+t*2)+(a.wind>0?10:0);
      const end=x*1.7+sin(t*3+k)*5;
      curl(x,2,x-4,-14,end+7,-reach+3,end,-reach,'#361933',6);
      curl(x,2,x-4,-14,end+7,-reach+3,end,-reach,col,1.3);
      petal(end,-reach+3,10,3,k*.6,'#5c2346',col);
      if(!weak) dot(end,-reach,1.8,2,pearl);
    }
    dot(0,0,22,16,'#301326',0,col,1.6);
    for(let j=-2;j<=2;j++) {
      petal(j*7,10,24,8,j*.27,'#321026',weak?'#a35246':'#973965',col);
      dot(j*6,10,1.5,2,col);
    }
    const wide=weak?3:8+sin(t*3);
    dot(5,-3,11,wide,ink,0,col);
    dot(8,-3,3,wide*.78,col);
    if(weak) {
      halo(0,0,43,gold);
      c.strokeStyle=gold;c.lineWidth=2;
      c.beginPath();c.arc(0,0,30,-PI/2,tau*a.exposed/6-PI/2);c.stroke();
    } else {
      for(let j=0;j<6;j++)dot(cos(t+j*6)*24,-(t*15+j*9)%41,1,1.7,'#ff87ccad');
    }
  }
  function bot() {
    const col=a.friendly?'#7afdd7':'#ff9a50', scan=a.task==='repair';
    const sweep=sin(t*2.7)*16;
    if(scan) {
      path([-4,2,sweep-21,52,sweep+19,52,4,2],null,0,col+'24');
      path([0,0,sweep,52],col+'85',1);
      dot(sweep,52,13,2,col+'9a');
    }
    for(const side of [-1,1]) {
      const k=31*side, y=scan?31+sin(t*5+side)*5:-4+cos(t*4)*6;
      const arm=[side*13,4,k,-8+sin(t*3)*4,k+side*4,y];
      path(arm,ink,8);path(arm,'#b67a44',5);path(arm,'#ffcf82',1);
      socket(k,arm[3],5,'#d4a568');
      for(const s of [-1,1]) path([k+side*4,y,k+side*4+s*5,y+7,k+side*4+s*3,y+11],col,2);
      if(scan && side>0)for(let j=0;j<5;j++)dot(k+4+7*cos(j+t*6),y+7+sin(j+t*13)*9,1,1,gold);
      petal(12*side,14,13+cos(t*17)*5,4,PI,col,'#89fbff02');
    }
    dot(0,0,25,19,'#392d2c',0,'#ce8952',2.2);
    for(let k=-2;k<=2;k++)dot(k*8,-12+Math.abs(k)*1.5,4,6,'#89533e',k*.26,'#efb771');
    dot(0,0,21,11,'#0c1c29',0,'#efd191');
    socket(scan?sweep*.6:Math.sign(DB.world.player.x-a.x)*8,0,8,col);
    for(let j=-2;j<=2;j++)path([j*4,13,j*4,17],col,1.6);
    halo(0,0,34,col);
  }
  function wisp() {
    const charge=a.aim ? 1-Math.max(0,a.wait)/.78 : 0;
    const rage=a.boss&&a.hp<5;
    const col=rage?'#ff615e':'#ff88b7';
    if(a.aim) {
      const d=a.aim;
      path([0,0,d.x*375,d.y*375],'#ff628898',1+charge*2);
      halo(0,0,94,'#ff174e');
    }
    if(a.boss)c.scale(1.64,1.64);
    c.rotate(.17*sin(t*2));
    for(let k=-4;k<=4;k++) {
      const sway=sin(t*3+k*1.8);
      const x=k*9+sway*12, y=42-4*Math.abs(k)+sin(t*2+k)*10;
      curl(k*4,4,k*7+17*sway,31,x-14*sway,19,x,y,'#310f2d',5);
      curl(k*4,4,k*7+17*sway,31,x-14*sway,19,x,y,'#c34f86',1);
      dot(x,y,1.6,3,col,sway);
      if (a.boss) {
        const angle=k*.4+.08*sway;
        petal(k*3,-8,35+10*cos(k+charge),6,angle,'#27152e','#bb436d','#fc8f90');
        dot(k*3+sin(angle)*29,-8-cos(angle)*29,1.8,1.8,gold);
      }
    }
    halo(0,0,45,'#b31768');
    dot(0,-4,24,22,'#1b0c23',0,col,1.6);
    for(let j=-2;j<=2;j++) {
      petal(j*6,8,28,7,j*.34,'#200c21','#78204c','#cf4475');
    }
    dot(0,-3,19,10+charge*3,ink,0,col);
    const x=DB.clamp((DB.world.player.x-a.x)*.04,-8,8);
    dot(x,-3,8,9+charge*3,col);
    dot(x,-3,3,8,'#400d29');
    dot(x-3,-6,2,2,pearl);
    if(a.aim)halo(x,-3,12+charge*21,'#ffdf93');
    for(let k=0;k<a.hp;k++)dot((k-(a.hp-1)/2)*4.3,13,1.25,2.1,gold);
  }
  function bloom() {
    const source=a.type==='source', u=source ? Math.max(0,1-a.wait) : a.open;
    const col=source?'#91f4ed':'#b5ffc4';
    for(let j=-4;j<=4;j++)petal(j*3,14,18+cos(j)*6+u*5,8,j*(.28+.09*u)+.08*sin(t+j),'#103541','#5fb0a4',col);
    for(let j=-2;j<=2;j++)petal(j*4,8,21+cos(t*2+j)*2,9,j*(.28+.3*u),'#267283',col,pearl);
    if(source)dot(0,0,10,4,ink,0,col);
    else socket(0,-1,6,col);
    halo(0,0,31+10*u,col);
  }
  function bubble() {
    c.scale(1+.05*sin(t*3),1-.05*sin(t*3));
    const sheen=c.createRadialGradient(-4,-6,2,0,0,19);
    sheen.addColorStop(0,'#d7ffff30');sheen.addColorStop(.68,'#6997dc16');sheen.addColorStop(1,'#89ffea91');
    dot(0,0,19,19,sheen,0,'#c2fff6',1.3);
    dot(-8,-10,6,2.2,'#f3fffa',-.6);
    dot(0,-13,1.7,1.4,pearl);
    curl(5,15,13,13,16,8,16,4,'#ffade3',2);
  }
  const rigs={moth,grazer,crawler,tainted,wisp,bot,source:bloom,cradle:bloom,bubble};
  function draw(ctx,actor,time) {
    if(!rigs[actor.type]) return false;
    c=ctx; a=actor; t=time+a.home*.1;
    c.save();c.lineCap='round';c.lineJoin='round';
    if(['crawler','grazer','tainted'].includes(a.type))c.scale(a.face||1,1);
    rigs[a.type]();
    if(a.hurt>.12)dot(0,0,23,17,'#fff7ce99');
    c.restore();
    return true;
  }
  return {draw};
})();
