const fix={
 naru:{serious:[288,139,66,38],sad:[276,134,69,37]},
 sumi:{serious:[219,206,51,73]},
 sensu:{surprise:[327,220,75,48],smile:[327,220,75,48]},
 uezono:{surprise:[335,237,83,54]},
 hiyori:{smile:[409,200,65,55]},
 pakki:{normal:[],rainbow:[],angry:[],blaze:[],excited:[],surprise:[]}
}
module.exports=require('./main-faces.json').filter(r=>fix[r.id]?.[r.face]).map(r=>({...r,rect:fix[r.id][r.face]}))
