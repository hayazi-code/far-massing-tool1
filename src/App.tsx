import { useMemo, useState } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Text, useTexture } from "@react-three/drei";

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

type FieldProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  suffix?: string;
};

function Field({ label, value, min, max, step = 1, onChange, suffix = "" }: FieldProps) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label>{label}: </label>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(clamp(next, min, max));
        }}
      /> {suffix}
      <br />
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%" }}
      />
    </div>
  );
}

type OutlinedBoxProps = {
  size: [number, number, number];
  position: [number, number, number];
  color: string;
  opacity?: number;
};

function OutlinedBox({ size, position, color, opacity = 1 }: OutlinedBoxProps) {
  const edgeGeometry = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size]);

  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} transparent opacity={opacity} />
      </mesh>
      <lineSegments geometry={edgeGeometry}>
        <lineBasicMaterial color="black" />
      </lineSegments>
    </group>
  );
}

type LotGuideProps = {
  lotWidth: number;
  lotDepth: number;
};

function LotGuide({ lotWidth, lotDepth }: LotGuideProps) {
  const texture = useTexture("https://threejs.org/examples/textures/terrain/grasslight-big.jpg");
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(lotWidth / 10, lotDepth / 10);
  const frontZ = lotDepth / 2;
  const rearZ = -lotDepth / 2;
  const sideX = lotWidth / 2;

  return (
    <group>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[lotWidth, lotDepth]} />
        <meshStandardMaterial map={texture} side={THREE.DoubleSide} />
      </mesh>

      <lineSegments>
        <edgesGeometry args={[new THREE.PlaneGeometry(lotWidth, lotDepth)]} />
        <lineBasicMaterial color="#555" />
      </lineSegments>

      <Text position={[0, 0.2, frontZ + 6]} fontSize={3} color="black">
        FRONT
      </Text>
      <Text position={[0, 0.2, rearZ - 6]} fontSize={3} color="black">
        REAR
      </Text>
      <Text position={[sideX + 8, 0.2, 0]} fontSize={3} color="black" rotation={[0, -Math.PI / 2, 0]}>
        SIDE
      </Text>
      <Text position={[-sideX - 8, 0.2, 0]} fontSize={3} color="black" rotation={[0, Math.PI / 2, 0]}>
        SIDE
      </Text>
    </group>
  );
}

type BuildingModel = {
  lotWidth: number;
  lotDepth: number;
  buildingWidth: number;
  buildingDepth: number;
  buildingCenterX: number;
  buildingCenterZ: number;
  totalHeight: number;
  baseHeight: number;
  upperHeight: number;
  towerWidth: number;
  towerDepth: number;
  towerCenterX: number;
  towerCenterZ: number;
  showSetbacks: boolean;
  realizedCoverage: number;
  realizedFAR: number;
  requestedFloorArea: number;
  deliveredFloorArea: number;
};

function BuildingMassing({ model }: { model: BuildingModel }) {
  const {
    buildingWidth,
    buildingDepth,
    buildingCenterX,
    buildingCenterZ,
    totalHeight,
    baseHeight,
    upperHeight,
    towerWidth,
    towerDepth,
    towerCenterX,
    towerCenterZ,
    showSetbacks,
  } = model;

  return (
    <group>
      <OutlinedBox
        position={[buildingCenterX, baseHeight / 2, buildingCenterZ]}
        size={[buildingWidth, baseHeight, buildingDepth]}
        color="#7a7a7a"
        opacity={0.95}
      />

      {showSetbacks && upperHeight > 0 && (
        <OutlinedBox
          position={[towerCenterX, baseHeight + upperHeight / 2, towerCenterZ]}
          size={[towerWidth, upperHeight, towerDepth]}
          color="#a0a0a0"
          opacity={0.95}
        />
      )}

      {!showSetbacks && upperHeight > 0 && (
        <OutlinedBox
          position={[buildingCenterX, totalHeight / 2, buildingCenterZ]}
          size={[buildingWidth, totalHeight, buildingDepth]}
          color="#8f8f8f"
          opacity={0.95}
        />
      )}
    </group>
  );
}

export default function App() {
  const [lotArea, setLotArea] = useState(5000);
  const [lotWidth, setLotWidth] = useState(50);
  const [lotCoverage, setLotCoverage] = useState(70);
  const [far, setFar] = useState(3);
  const [heightLimit, setHeightLimit] = useState(65);
  const [baseHeight, setBaseHeight] = useState(40);
  const [frontSetback, setFrontSetback] = useState(10);
  const [rearSetback, setRearSetback] = useState(10);
  const [sideSetback, setSideSetback] = useState(5);
  const [showSetbacks, setShowSetbacks] = useState(true);

  const model = useMemo<BuildingModel>(() => {
    const safeLotWidth = clamp(lotWidth, 20, 200);
    const safeLotArea = clamp(lotArea, 1000, 50000);
    const safeCoverage = clamp(lotCoverage, 10, 100) / 100;
    const lotDepth = safeLotArea / safeLotWidth;

    const maxBuildingWidth = clamp(safeLotWidth - sideSetback * 2, 8, safeLotWidth);
    const maxBuildingDepth = clamp(lotDepth - frontSetback - rearSetback, 8, lotDepth);
    const allowedCoverageArea = safeLotArea * safeCoverage;
    const setbackEnvelopeArea = maxBuildingWidth * maxBuildingDepth;
    const baseFloorplateArea = Math.min(allowedCoverageArea, setbackEnvelopeArea);

    const envelopeRatio = maxBuildingWidth / maxBuildingDepth;
    let buildingWidth = Math.sqrt(baseFloorplateArea * envelopeRatio);
    let buildingDepth = baseFloorplateArea / buildingWidth;

    if (buildingWidth > maxBuildingWidth) {
      buildingWidth = maxBuildingWidth;
      buildingDepth = baseFloorplateArea / buildingWidth;
    }
    if (buildingDepth > maxBuildingDepth) {
      buildingDepth = maxBuildingDepth;
      buildingWidth = baseFloorplateArea / buildingDepth;
    }

    buildingWidth = clamp(buildingWidth, 8, maxBuildingWidth);
    buildingDepth = clamp(buildingDepth, 8, maxBuildingDepth);

    const leftX = -safeLotWidth / 2 + sideSetback;
    const rightX = safeLotWidth / 2 - sideSetback;
    const frontZ = lotDepth / 2 - frontSetback;
    const rearZ = -lotDepth / 2 + rearSetback;

    const buildingCenterX = (leftX + rightX) / 2;
    const buildingCenterZ = (frontZ + rearZ) / 2;

    const requestedFloorArea = safeLotArea * far;
    const baseOnlyHeight = (requestedFloorArea / baseFloorplateArea) * 10;
    const totalHeight = Math.min(baseOnlyHeight, heightLimit);
    const actualBaseHeight = clamp(baseHeight, 10, totalHeight);
    const upperHeight = Math.max(totalHeight - actualBaseHeight, 0);

    const towerWidth = clamp(buildingWidth - sideSetback * 2, 6, buildingWidth);
    const towerDepth = clamp(buildingDepth - frontSetback - rearSetback, 6, buildingDepth);

    const towerFrontZ = frontZ - frontSetback;
    const towerRearZ = rearZ + rearSetback;
    const towerCenterZ = towerFrontZ > towerRearZ ? (towerFrontZ + towerRearZ) / 2 : buildingCenterZ;
    const towerCenterX = buildingCenterX;

    const deliveredFloorArea = baseFloorplateArea * (totalHeight / 10);
    const realizedFAR = deliveredFloorArea / safeLotArea;
    const realizedCoverage = baseFloorplateArea / safeLotArea;

    return {
      lotWidth: safeLotWidth,
      lotDepth,
      buildingWidth,
      buildingDepth,
      buildingCenterX,
      buildingCenterZ,
      totalHeight,
      baseHeight: actualBaseHeight,
      upperHeight,
      towerWidth,
      towerDepth,
      towerCenterX,
      towerCenterZ,
      showSetbacks,
      realizedCoverage,
      realizedFAR,
      requestedFloorArea,
      deliveredFloorArea,
    };
  }, [lotArea, lotWidth, lotCoverage, far, heightLimit, baseHeight, frontSetback, rearSetback, sideSetback, showSetbacks]);

  return (
    <div style={{ display: "flex", gap: 20, padding: 12, fontFamily: "Arial, sans-serif" }}>
      <div style={{ width: 320 }}>
        <h2>FAR Tool</h2>

        <Field label="Lot Area" value={lotArea} min={1000} max={50000} onChange={setLotArea} suffix="sf" />
        <Field label="Lot Width" value={lotWidth} min={20} max={200} onChange={setLotWidth} suffix="ft" />
        <Field label="Lot Coverage" value={lotCoverage} min={10} max={100} onChange={setLotCoverage} suffix="%" />
        <Field label="FAR" value={far} min={0.5} max={15} step={0.1} onChange={setFar} />
        <Field label="Height Limit" value={heightLimit} min={20} max={400} onChange={setHeightLimit} suffix="ft" />
        <Field label="Base Height" value={baseHeight} min={10} max={200} onChange={setBaseHeight} suffix="ft" />
        <Field label="Front Setback" value={frontSetback} min={0} max={40} onChange={setFrontSetback} suffix="ft" />
        <Field label="Rear Setback" value={rearSetback} min={0} max={40} onChange={setRearSetback} suffix="ft" />
        <Field label="Side Setback" value={sideSetback} min={0} max={20} onChange={setSideSetback} suffix="ft" />

        <label>
          <input type="checkbox" checked={showSetbacks} onChange={(e) => setShowSetbacks(e.target.checked)} /> Show Setbacks
        </label>

        <div style={{ marginTop: 16, fontSize: 14, lineHeight: 1.5 }}>
          <div><strong>Front:</strong> top edge of the lot</div>
          <div><strong>Rear:</strong> bottom edge of the lot</div>
          <div><strong>Sides:</strong> left and right lot lines</div>
          <div style={{ marginTop: 10 }}><strong>Realized Coverage:</strong> {(model.realizedCoverage * 100).toFixed(1)}%</div>
          <div><strong>Realized FAR:</strong> {model.realizedFAR.toFixed(2)}</div>
        </div>
      </div>

      <div style={{ flex: 1, height: "650px", border: "1px solid #ccc" }}>
        <Canvas camera={{ position: [90, 85, 90], fov: 40 }}>
          <ambientLight intensity={0.8} />
          <directionalLight position={[60, 80, 40]} intensity={1} />
          <Grid args={[200, 200]} cellSize={5} cellThickness={0.5} sectionSize={25} sectionThickness={1} />
          <LotGuide lotWidth={model.lotWidth} lotDepth={model.lotDepth} />
          <BuildingMassing model={model} />
          <OrbitControls />
          
        </Canvas>
      </div>
    </div>
  );
}
