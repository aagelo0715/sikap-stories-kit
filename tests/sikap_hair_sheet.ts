import {createCanvas,loadImage} from "@napi-rs/canvas";
import {writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {SIKAP_LOOKS} from "../kit/character/sikap_hair";

const crops=[[125,320,390],[28,93,610],[99,420,380],[474,366,245],[474,452,246],[70,316,524],[123,335,406],[452,574,200],[190,449,284],[0,615,246],[435,580,285],[28,580,555]];
const dir="out/hair_study";
async function sheet(reference?:string){
  const page=createCanvas(1620,2110),g=page.getContext("2d");
  const label=(value:string,x:number,y:number,size:number,color:string,bold=false)=>{
    g.fillStyle=color;g.font=(bold?"bold ":"")+size+"px Arial";g.fillText(value,x,y);
  };
  g.fillStyle="#f8f3e9";g.fillRect(0,0,1620,2110);
  g.fillStyle="#203d36";g.fillRect(0,0,1620,150);
  label("SIKAP STORIES     /     CHARACTER DESIGN",47,47,23,"#ffbf76",true);
  label("Classroom hairstyles",45,116,56,"#fff6e9",true);
  label(reference?"Reference    /    Front    /    Three-quarter":"Front    /    Three-quarter    /    Back",1030,110,27,"#fff6e9");
  for(let i=0;i<SIKAP_LOOKS.length;i++){
    const [preset,title,seconds]=SIKAP_LOOKS[i];
    const x=45+(i%2)*780,y=182+Math.floor(i/2)*315;
    label(String(i+1).padStart(2,"0"),x,y+24,25,"#a0472d",true);
    label(title,x+50,y+24,28,"#21382e",true);
    if(reference)label(seconds+" s",x+610,y+24,21,"#72513a");
    for(let j=0;j<3;j++){
      const dx=x+j*244,dy=y+41;
      if(reference&&j===0){
        const [a,b,w]=crops[i];
        const sample=execFileSync("ffmpeg",["-loglevel","error","-ss",String(seconds),"-i",reference,"-vf",
          "crop="+w+":"+w+":"+a+":"+b,"-frames:v","1","-f","image2pipe","-vcodec","png","-"]);
        g.drawImage(await loadImage(sample),dx,dy,236,221);
      }else{
        const n=i+(reference?j-1:j)*SIKAP_LOOKS.length;
        const shot=await loadImage(dir+"/portraits/element-"+String(n).padStart(2,"0")+".png");
        g.drawImage(shot,0,220,540,506,dx,dy,236,221);
      }
    }
    label(preset,x,y+290,22,"#69524a");
  }
  label("SIKAP STORIES   /   12 PRESETS",45,2090,18,"#a0472d",true);
  label(reference?"Source footage     style i like.mp4":"The crest is shown with a removable cloth headband in front view.",710,2090,20,"#694a3b");
  writeFileSync(reference?dir+"/comparison.jpg":"references/sikap_hair.jpg",page.toBuffer("image/jpeg",94));
}
sheet().then(()=>process.argv[2]?sheet(process.argv[2]):undefined).catch(e=>{console.error(e);process.exitCode=1;});
