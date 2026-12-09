"""Pack SSDLite convolution weights as per-channel INT8 for the browser."""

import argparse
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper


def compact_detector(source: Path, destination: Path) -> None:
    if source.resolve() == destination.resolve():
        raise ValueError("Choose a separate file for the compact detector.")

    model = onnx.load(source)
    graph = model.graph
    convolution_weights = {
        node.input[1]
        for node in graph.node
        if node.op_type == "Conv" and node.domain == "" and len(node.input) > 1
    }
    initializers = []
    dequantizers = []
    for tensor in graph.initializer:
        if tensor.name not in convolution_weights or tensor.data_type != TensorProto.FLOAT:
            initializers.append(tensor)
            continue

        weights = numpy_helper.to_array(tensor)
        output_channels = weights.reshape(weights.shape[0], -1)
        scales = np.max(np.abs(output_channels), axis=1) / np.float32(127)
        scales[scales == 0] = 1
        broadcast = scales.reshape((-1,) + (1,) * (weights.ndim - 1))
        quantized = np.rint(weights / broadcast).clip(-127, 127).astype(np.int8)
        weight_name = f"{tensor.name}.int8"
        scale_name = f"{tensor.name}.scale"
        zero_name = f"{tensor.name}.zero"
        initializers.extend((
            numpy_helper.from_array(quantized, weight_name),
            numpy_helper.from_array(scales, scale_name),
            numpy_helper.from_array(np.zeros(weights.shape[0], dtype=np.int8), zero_name),
        ))
        # Leave the Conv inputs and outputs in float32 so the browser runs the same graph.
        dequantizers.append(helper.make_node(
            "DequantizeLinear", [weight_name, scale_name, zero_name],
            [tensor.name], axis=0,
        ))

    if not dequantizers:
        raise ValueError("No float32 convolution weights found.")
    del graph.initializer[:]
    graph.initializer.extend(initializers)
    nodes = list(graph.node)
    del graph.node[:]
    graph.node.extend(dequantizers + nodes)
    onnx.checker.check_model(model, full_check=True)
    destination.parent.mkdir(parents=True, exist_ok=True)
    onnx.save(model, destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=Path("web/public/models/detector.onnx"))
    parser.add_argument(
        "--output", type=Path, default=Path("artifacts/detector-comparison/detector-int8.onnx"),
    )
    args = parser.parse_args()
    compact_detector(args.source, args.output)
    print(f"{args.source.stat().st_size:,} -> {args.output.stat().st_size:,} bytes")
