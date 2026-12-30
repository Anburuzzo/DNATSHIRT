const fs = require("node:fs");
const assert = require("node:assert/strict");
const ts = require("typescript");
const source = fs.readFileSync("src/components/KeyboardForm.tsx","utf8");
const {outputText} = ts.transpileModule(source, {compilerOptions: {
  module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
}});
const out = {};
let focused = false, dismissed = false, hasNext = false;
const current = {}, second = {focus: () => {focused = true;}};
const form = {fields:new Set([current,second]), reveal:()=>{}};
const react = {
  createContext:()=>({}), forwardRef:f=>f, useContext:()=>form,
  useRef:()=>({current}), useId:()=>"test", useState:()=>[hasNext,v=>{hasNext=v;}],
  useEffect:()=>{}, useImperativeHandle:()=>{}
};
react.default = react;
const mocks = {
  react, "react/jsx-runtime": {jsx:(_,p)=>p,jsxs:(_,p)=>p},
  "react-native":{Keyboard:{dismiss:()=>{dismissed=true;}},Platform:{OS:"ios"}},
};
new Function("exports","require",outputText)(out,name=>mocks[name]);
const delta=out.scrollDelta;
assert.equal(delta(20,360,50,48),0);
assert.equal(delta(20,360,350,48),38);
assert.equal(delta(20,240,350,48),158);
assert.equal(delta(20,360,8,48),-12);
assert.equal(delta(20,20,350,48),0);
const field = props => out.TextInput(props).children[0];
field({}).onFocus({});
assert.equal(field({}).returnKeyType,"next");
field({}).onSubmitEditing();
assert.ok(focused);
form.fields.delete(second);
field({}).onFocus({});
assert.equal(field({}).returnKeyType,"done");
field({}).onSubmitEditing();
assert.ok(dismissed);
assert.equal(field({multiline:true}).submitBehavior,undefined);
const submit=()=>{};
assert.equal(field({onSubmitEditing:submit}).onSubmitEditing,submit);
assert.ok(field({keyboardType:"number-pad"}).inputAccessoryViewID);
mocks["react-native"].Platform.OS="android";
assert.equal(field({keyboardType:"number-pad"}).inputAccessoryViewID,undefined);
console.log("Keyboard geometry, next/done, multiline and accessory tests passed");
