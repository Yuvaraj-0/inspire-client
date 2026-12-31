package com.techvstore.seller;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.razorpay.Checkout;

@CapacitorPlugin(name = "SellerBilling")
public class SellerBillingPlugin extends Plugin {
    private boolean opening;

    @PluginMethod
    public void open(PluginCall call) {
        String key = call.getString("key", "");
        String subscription = call.getString("subscriptionId", "");
        String name = call.getString("name", "").trim();
        int amount = call.getInt("amount", 0);
        if (!key.matches("rzp_test_[A-Za-z0-9]+") || !subscription.matches("sub_[A-Za-z0-9]+")
                || name.isEmpty() || amount <= 0) {
            call.reject("Invalid test subscription.", "INVALID_SUBSCRIPTION");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (opening) {
                call.reject("A checkout is already open.", "BUSY");
                return;
            }
            opening = true;
            try {
                Intent intent = new Intent(getActivity(), SubscriptionActivity.class)
                    .putExtra("key", key).putExtra("subscription", subscription)
                    .putExtra("name", name).putExtra("amount", amount);
                startActivityForResult(call, intent, "checkoutClosed");
            } catch (RuntimeException e) {
                opening = false;
                call.reject("Checkout unavailable.", "UNAVAILABLE");
            }
        });
    }

    @ActivityCallback
    private void checkoutClosed(PluginCall call, ActivityResult result) {
        opening = false;
        if (call == null) return;
        int code = result.getResultCode();
        if (code != Activity.RESULT_OK && code != Activity.RESULT_CANCELED) {
            call.reject("Payment could not be confirmed.", "CHECKOUT_FAILED");
            return;
        }
        JSObject response = new JSObject();
        response.put("status", code == Activity.RESULT_OK ? "submitted" : "cancelled");
        call.resolve(response);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Checkout.clearUserData(getContext());
                call.resolve();
            } catch (RuntimeException e) {
                call.reject("Unable to clear checkout data.");
            }
        });
    }
}
